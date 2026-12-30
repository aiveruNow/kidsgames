package dk.kidsgames.tv.preview;

import android.app.*;
import android.content.Context;
import android.net.*;
import android.os.*;
import android.webkit.*;
import android.widget.Toast;
import java.net.*;
import java.util.concurrent.*;
import io.nayuki.qrcodegen.QrCode;
import static java.nio.charset.StandardCharsets.UTF_8;

final class ConnectPairing implements ConnectServer.Listener {
    private final MainActivity owner;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private volatile ConnectServer server;
    private ConnectServer running; // owned by the single worker
    private final android.content.SharedPreferences prefs;
    private final ConnectServer.Devices devices=new ConnectServer.Devices(){
        public String read(int i){return prefs.getString("pad"+i,null);}
        public void save(int i,String key){prefs.edit().putString("pad"+i,key).apply();}
    };
    private String latestQuiz="null",latestLayout="null";
    private String[] latestOwn;
    private volatile CloudConnect cloud;
    private boolean ensureCloud(){
        if(cloud!=null)return true;
        try{cloud=new CloudConnect(owner,this,server);return true;}
        catch(Exception e){return false;}
    }
    void syncCloud(){
        if(cloud==null)return;
        cloud.update("mode",mode);
        cloud.update("layout",latestLayout);
        if(latestOwn!=null)for(int i=0;i<4;i++)cloud.update("own"+(i+1),latestOwn[i]);
        if(!"null".equals(latestQuiz))cloud.update("quiz",latestQuiz);
    }
    void cloudReady(String value){cloudReady(value,"");}
    void cloudReady(String value,String digits){
        if(screen==null||next==0||local)return;
        ui.removeCallbacks(fallback);
        pin=digits;
        show("https://aiverunow.github.io/kidsgames/remote/#"+value);
    }
    void cloudError(){
        if(removing){removing=false;toast("Kunne ikke fjerne telefonen. Prøv igen.");}
        else if(screen!=null&&next!=0&&code.isEmpty())localCode();
    }
    void removed(int n){removing=false;}
    /** Sends each player their own screen. Nobody receives another player's secret. */
    void layouts(String[] data){
        latestOwn=data;
        if(cloud!=null)for(int i=0;i<4;i++)cloud.update("own"+(i+1),data[i]);
        ConnectServer active=server;
        if(active!=null)worker.execute(()->active.layouts(data));
    }
    /** Connected player numbers, such as "1,3". */
    String connected(){
        ConnectServer active=server;
        CloudConnect web=cloud;
        StringBuilder list=new StringBuilder();
        for(int i=0;i<4;i++)if(active!=null&&active.connected(i)||web!=null&&web.online[i])
            list.append(list.length()==0?"":",").append(i+1);
        return list.toString();
    }
    void layout(String data){
        latestLayout=data;
        latestOwn=null;
        if(cloud!=null)cloud.update("layout",data);
        ConnectServer active=server;
        if(active!=null)worker.execute(()->active.layout(data));
    }
    private static final String[] COLORS={"Rød","Blå","Gul","Grøn"};
    private boolean opening;
    private Dialog dialog;
    private String mode="menu";
    private int generation;

    ConnectPairing(MainActivity owner){
        this.owner=owner;
        prefs=owner.getSharedPreferences("connect_devices",Context.MODE_PRIVATE);
    }
    void mode(String id){
        latestQuiz="null";
        if(id==null||!id.split(":")[0].equals(mode.split(":")[0]))layout("null");
        mode=id==null?"menu":id;
        ConnectServer active=server;
        String next=mode;
        if(cloud!=null){cloud.update("quiz","null");cloud.update("mode",next);}
        if(active!=null)worker.execute(()->active.changeMode(next));
    }
    void quiz(String data){
        latestQuiz=data;
        if(cloud!=null)cloud.update("quiz",data);
        ConnectServer active=server;
        if(active!=null)worker.execute(()->active.publish(data));
    }
    private String localAddress() throws Exception {
        ConnectivityManager manager=(ConnectivityManager)owner.getSystemService(Context.CONNECTIVITY_SERVICE);
        for(Network network:manager.getAllNetworks()){
            NetworkCapabilities caps=manager.getNetworkCapabilities(network);
            if(caps==null||(!caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                    &&!caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)))continue;
            LinkProperties props=manager.getLinkProperties(network);
            if(props!=null)for(LinkAddress link:props.getLinkAddresses()){
                InetAddress ip=link.getAddress();
                if(ip instanceof Inet4Address && ip.isSiteLocalAddress())return ip.getHostAddress();
            }
        }
        throw new java.io.IOException("No private IPv4");
    }
    void suspend(){stop();}
    void restore(){
        if(!prefs.getAll().isEmpty())start(false,0);
    }
    void show(){
        if(dialog==null&&!opening){opening=true;start(true,0);}
    }
    private void start(boolean displayCode,int attempt){
        int ticket=generation;
        worker.execute(()->{
            try{
                String address=localAddress();
                if(running!=null&&!address.equals(running.getHostname())){
                    running.stop();
                    running=null;
                }
                if(running==null){
                    String page=new String(ContentStore.read(owner.getAssets().open("controller.html"),524288),UTF_8);
                    ConnectServer fresh=new ConnectServer(address,page,this,devices,
                        file->ContentStore.read(owner.getAssets().open(file),262144));
                    try{fresh.start(12000,true);}
                    catch(Exception failure){fresh.stop();throw failure;}
                    running=fresh;
                }
                ConnectServer active=running;
                ui.post(()->{
                    if(ticket!=generation||owner.isDestroyed())return;
                    if(server!=active){
                        if(cloud!=null){cloud.stop();cloud=null;}
                        server=active;
                        if(active.hasCloud())ensureCloud();
                        String nowMode=mode,nowQuiz=latestQuiz,nowLayout=latestLayout;
                        String[] nowOwn=latestOwn;
                        worker.execute(()->{active.changeMode(nowMode);active.layout(nowLayout);if(nowOwn!=null)active.layouts(nowOwn);active.publish(nowQuiz);});
                    }
                    if(displayCode){opening=false;if(screen==null)display();else offer();}
                });
            }catch(Exception e){
                ui.post(()->{
                    if(ticket!=generation||owner.isDestroyed())return;
                    if(displayCode){opening=false;if(screen==null)display();failed=true;render();}
                    else if(attempt<5)ui.postDelayed(()->{
                        if(ticket==generation && server==null)start(false,attempt+1);
                    },2000);
                });
            }
        });
    }
    private void toast(String msg){Toast.makeText(owner,msg,Toast.LENGTH_SHORT).show();}

    // The screen is pair.html. It gets the four seats and the code for the next free one.
    private static final int RENEW=105000; // A code lasts two minutes.
    private WebView screen;
    private int next;
    private String pin="",code="",shown="";
    private boolean local,failed,removing;
    private long offered,opened;
    private final Runnable fallback=this::localCode;
    private final Runnable tick=new Runnable(){
        @Override public void run(){
            if(screen==null)return;
            ConnectServer active=server;
            long now=SystemClock.elapsedRealtime();
            if(now-opened>600000){dialog.dismiss();return;}
            // The next player can scan as soon as a seat is taken or freed.
            if(active!=null&&!failed&&(next==0?active.count()<4:active.paired(next-1)||now-offered>RENEW))offer();
            else render();
            ui.postDelayed(this,400);
        }
    };
    boolean open(){return dialog!=null;}
    void close(){if(dialog!=null)dialog.dismiss();}
    private void closed(){
        dialog=null;
        ui.removeCallbacks(tick);ui.removeCallbacks(fallback);
        if(screen!=null)screen.destroy();
        screen=null;
    }
    private void display(){
        Dialog d=new Dialog(owner,android.R.style.Theme_Material_NoActionBar_Fullscreen);
        WebView view=new WebView(owner);
        String page;
        try{page=new String(ContentStore.read(owner.getAssets().open("pair.html"),65536),UTF_8);}
        catch(java.io.IOException e){toast("Kunne ikke åbne Connect.");return;}
        dialog=d;screen=view;
        code=shown="";next=0;local=failed=removing=false;
        opened=SystemClock.elapsedRealtime();
        view.setBackgroundColor(0xff0e4547);
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        view.addJavascriptInterface(new Object(){
            @JavascriptInterface public void close(){act(()->d.dismiss());}
            @JavascriptInterface public void remove(int n){act(()->forget(n));}
            @JavascriptInterface public void retry(){act(()->{failed=false;opening=true;start(true,0);});}
            private void act(Runnable action){ui.post(()->{if(dialog==d)action.run();});}
        },"Pair17");
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
            @Override public void onPageFinished(WebView w,String url){if(screen==w){shown="";ui.removeCallbacks(tick);tick.run();}}
        });
        d.setContentView(view);
        d.setOnDismissListener(ignored->{
            if(dialog!=d)return;
            closed();
            if(cloud!=null)cloud.cancel();
            if(server!=null){
                server.cancelInvite();
                if(!server.remembered())stop();
            }
        });
        d.show();
        view.requestFocus();
        view.loadDataWithBaseURL("https://appassets.androidplatform.net/",page,"text/html","UTF-8",null);
    }
    /** Asks for a code online. Without internet, the TV makes one for the home network itself. */
    private void offer(){
        pin="";failed=local=false;
        offered=SystemClock.elapsedRealtime();
        int seat=server.reserveCloud();
        if(seat!=next)code="";
        next=seat;
        ui.removeCallbacks(fallback);
        if(seat==0){if(cloud!=null)cloud.cancel();}
        else if(ensureCloud()){cloud.open(seat);ui.postDelayed(fallback,8000);}
        else localCode();
        render();
    }
    private void localCode(){
        ui.removeCallbacks(fallback);
        if(screen==null||next==0||server==null)return;
        pin="";local=true;
        if(cloud!=null)cloud.cancel();
        show(server.invite());
    }
    private void show(String link){
        QrCode qr=QrCode.encodeText(link,QrCode.Ecc.MEDIUM);
        StringBuilder rows=new StringBuilder();
        for(int y=0;y<qr.size;y++){
            if(y>0)rows.append('\n');
            for(int x=0;x<qr.size;x++)rows.append(qr.getModule(x,y)?'1':'0');
        }
        code=rows.toString();
        render();
    }
    private void render(){
        ConnectServer active=server;
        if(screen==null)return;
        StringBuilder seats=new StringBuilder();
        for(int i=0;i<4;i++)seats.append(i==0?"":",").append(active==null||!active.paired(i)?0:
            active.connected(i)||cloud!=null&&cloud.online[i]?2:1);
        String state="{seats:["+seats+"],next:"+next+",failed:"+failed+",pin:"+org.json.JSONObject.quote(pin)+",code:"+org.json.JSONObject.quote(code)+"}";
        if(state.equals(shown))return;
        shown=state;
        screen.evaluateJavascript("window.Pair||typeof Pair!=='undefined'?Pair.set("+state+"):0",null);
    }
    private void forget(int n){
        ConnectServer active=server;
        if(active==null||n<1||n>4||!active.paired(n-1))return;
        if(active.remoteId(n-1)==null){worker.execute(()->active.forget(n-1));return;}
        removing=true;
        if(ensureCloud())cloud.forget(n-1);else cloudError();
    }
    @Override public void joined(ConnectServer source,int player){
        ui.post(()->{
            if(source!=server)return;
            if(dialog==null)toast(COLORS[player-1]+" er tilsluttet");
        });
    }
    @Override public void input(ConnectServer source,int player,String action){
        ui.post(()->{
            if(server!=source)return;
            if(dialog==null||action.startsWith("p")||"release".equals(action))owner.controllerKey(player,action);
            else if("back".equals(action)||"ok".equals(action))dialog.dismiss();
        });
    }
    void stop(){
        opening=false;
        generation++;
        if(cloud!=null){cloud.stop();cloud=null;}
        server=null;
        if(dialog!=null){dialog.dismiss();closed();}
        worker.execute(()->{if(running!=null){running.stop();running=null;}});
    }
    void destroy(){stop();ui.removeCallbacksAndMessages(null);worker.shutdown();}
}
