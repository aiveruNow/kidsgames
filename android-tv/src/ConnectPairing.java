package dk.kidsgames.tv.preview;

import android.app.*;
import android.content.Context;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.*;
import android.os.*;
import android.util.TypedValue;
import android.view.*;
import android.widget.*;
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
    private ImageView secureQR;
    private TextView secureHelp;
    private boolean ensureCloud(){
        if(cloud!=null)return true;
        try{cloud=new CloudConnect(owner,this,server);return true;}
        catch(Exception e){cloudError();return false;}
    }
    void syncCloud(){
        if(cloud==null)return;
        cloud.update("mode",mode);
        cloud.update("layout",latestLayout);
        if(latestOwn!=null)for(int i=0;i<4;i++)cloud.update("own"+(i+1),latestOwn[i]);
        if(!"null".equals(latestQuiz))cloud.update("quiz",latestQuiz);
    }
    void cloudReady(String value){
        ImageView target=secureQR;
        if(target==null)return;
        worker.execute(()->{
            Bitmap qr=bitmap("https://aiverunow.github.io/kidsgames/remote/#"+value);
            ui.post(()->{
                if(secureQR!=target)return;
                target.setImageBitmap(qr);
                secureHelp.setText("Scan med din mobil på samme Wi-Fi. Internet kræves ved tilslutning. I Safari kan du vælge Del og Føj til hjemmeskærm.");
            });
        });
    }
    void cloudError(){
        toast("Kunne ikke kontakte Connect. Prøv igen.");
        if(secureHelp!=null)secureHelp.setText("Gå tilbage og åbn Connect igen for den lokale kode.");
    }
    void removed(int n){
        if(dialog!=null)dialog.dismiss();
        toast("Spiller "+n+" er fjernet");
    }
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
                Bitmap code=displayCode&&active.count()<4?bitmap(active.invite()):null;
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
                    if(displayCode){opening=false;display(code);}
                });
            }catch(Exception e){
                ui.post(()->{
                    if(ticket!=generation||owner.isDestroyed())return;
                    if(displayCode){opening=false;toast("Tjek TV’ets Wi-Fi, og prøv igen.");}
                    else if(attempt<5)ui.postDelayed(()->{
                        if(ticket==generation && server==null)start(false,attempt+1);
                    },2000);
                });
            }
        });
    }
    private static Bitmap bitmap(String data){
        QrCode qr=QrCode.encodeText(data,QrCode.Ecc.MEDIUM);
        int size=(qr.size+8)*12;
        Bitmap image=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(image);
        canvas.drawColor(Color.WHITE);
        Paint ink=new Paint();
        ink.setColor(Color.BLACK);
        for(int y=0;y<qr.size;y++)for(int x=0;x<qr.size;x++)if(qr.getModule(x,y))
            canvas.drawRect(12*(x+4),12*(y+4),12*(x+5),12*(y+5),ink);
        return image;
    }
    private void toast(String msg){Toast.makeText(owner,msg,Toast.LENGTH_SHORT).show();}
    private TextView label(String text,int size,int color){
        TextView t=new TextView(owner);
        t.setText(text);t.setTextColor(color);t.setTextSize(TypedValue.COMPLEX_UNIT_PX,size);
        t.setGravity(Gravity.CENTER_VERTICAL);
        return t;
    }
    private void display(Bitmap image){
        int unit=Math.max(4,owner.getResources().getDisplayMetrics().heightPixels/100);
        Dialog d=new Dialog(owner,android.R.style.Theme_Material_NoActionBar_Fullscreen);
        dialog=d;
        LinearLayout row=new LinearLayout(owner);
        row.setGravity(Gravity.CENTER);
        row.setBackgroundColor(0xff080e17);
        ImageView qr=new ImageView(owner);
        if(image!=null){
            qr.setImageBitmap(image);
            qr.setContentDescription("Scan for at forbinde til KuttiPlay");
            row.addView(qr,62*unit,62*unit);
        }
        LinearLayout side=new LinearLayout(owner);
        side.setOrientation(LinearLayout.VERTICAL);
        side.setGravity(Gravity.CENTER_VERTICAL);
        side.setPadding(8*unit,0,0,0);
        row.addView(side,90*unit,90*unit);
        TextView name=label("KuttiPlay Connect",7*unit,0xff61eed2);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        side.addView(name);
        TextView help=label(image==null?"Fire enheder er gemt. Fjern en enhed for at tilføje en ny.":
            "Scan for lokal styring på samme Wi-Fi. Vælg HTTPS for at få webappen.\n\nKoden gælder i 2 minutter.",4*unit,Color.WHITE);
        help.setPadding(0,3*unit,0,4*unit);
        side.addView(help);
        LinearLayout actions=new LinearLayout(owner);
        side.addView(actions);
        TextView cancel=button("Tilbage",unit);
        cancel.setOnClickListener(v->d.dismiss());
        actions.addView(cancel);
        if(image!=null){
            TextView secure=button("HTTPS",unit);
            actions.addView(secure);
            secure.setOnClickListener(v->{
                int slot=server.reserveCloud();
                if(slot==0){d.dismiss();return;}
                secureQR=qr;secureHelp=help;
                secure.setEnabled(false);cancel.requestFocus();
                name.setText("Connect · HTTPS");
                qr.setImageDrawable(null);
                help.setText("Henter sikker kode …");
                if(ensureCloud())cloud.open(slot);
            });
        }
        if(server.remembered()){
            TextView manage=button("Enheder",unit);
            manage.setOnClickListener(v->{
                server.cancelInvite();
                secureQR=null;secureHelp=null;
                if(cloud!=null)cloud.cancel();
                manageDevices(d,unit);
            });
            actions.addView(manage);
        }
        d.setContentView(row);
        d.setOnDismissListener(ignored->{
            if(dialog!=d)return;
            secureQR=null;secureHelp=null;
            if(cloud!=null)cloud.cancel();
            dialog=null;
            if(server!=null){
                server.cancelInvite();
                if(!server.remembered())stop();
            }
        });
        d.show();
        cancel.requestFocus();
        ui.postDelayed(()->{if(dialog==d && d.isShowing()){d.dismiss();toast("Åbn Connect igen for en ny kode.");}},120000);
    }
    private void manageDevices(Dialog d,int unit){
        LinearLayout list=new LinearLayout(owner);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setGravity(Gravity.CENTER);
        list.setBackgroundColor(0xff080e17);
        list.addView(label("Gemte enheder",6*unit,0xff61eed2));
        list.addView(label("Vælg en spiller for at fjerne parringen.",3*unit,Color.WHITE));
        TextView back=button("Tilbage",unit);
        back.setOnClickListener(v->d.dismiss());
        list.addView(back);
        for(int i=0;i<4;i++){
            if(!server.paired(i))continue;
            int slot=i;
            String name="Spiller "+(slot+1)+(server.remoteId(i)!=null?" · HTTPS":"");
            TextView remove=button(name+(server.connected(i)||cloud!=null&&cloud.online[i]?"   •   Tilsluttet":"   •   Offline"),unit);
            remove.setOnClickListener(v->{
                if(!remove.isSelected()){
                    remove.setSelected(true);
                    remove.setText("Tryk OK igen for at fjerne "+name);
                    return;
                }
                ConnectServer current=server;
                if(current.remoteId(slot)!=null){
                    if(ensureCloud())cloud.forget(slot);
                    return;
                }
                worker.execute(()->current.forget(slot));
                d.dismiss();
                toast(name+" er fjernet");
            });
            list.addView(remove);
        }
        d.setContentView(list);
        back.requestFocus();
    }
    private TextView button(String title,int unit){
        TextView t=label(title,4*unit,Color.WHITE);
        t.setFocusable(true);
        t.setPadding(3*unit,2*unit,3*unit,2*unit);
        t.setOnFocusChangeListener((v,selected)->{
            GradientDrawable bg=new GradientDrawable();
            bg.setCornerRadius(unit*2);
            bg.setColor(selected?0xff61eed2:0xff162737);
            t.setBackground(bg);
            t.setTextColor(selected?0xff08121b:Color.WHITE);
        });
        return t;
    }
    @Override public void joined(ConnectServer source,int player){
        ui.post(()->{
            if(source!=server)return;
            if(dialog!=null)dialog.dismiss();
            toast("Spiller "+player+" er tilsluttet");
        });
    }
    @Override public void input(ConnectServer source,int player,String action){
        ui.post(()->{
            if(server!=source)return;
            if(dialog==null)owner.controllerKey(player,action);
            else if("back".equals(action))dialog.dismiss();
        });
    }
    void stop(){
        opening=false;
        generation++;
        secureQR=null;secureHelp=null;
        if(cloud!=null){cloud.stop();cloud=null;}
        server=null;
        if(dialog!=null){dialog.dismiss();dialog=null;}
        worker.execute(()->{if(running!=null){running.stop();running=null;}});
    }
    void destroy(){stop();ui.removeCallbacksAndMessages(null);worker.shutdown();}
}
