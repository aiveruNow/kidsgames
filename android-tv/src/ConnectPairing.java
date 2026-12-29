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
    private ConnectServer server, sleeping;
    private Dialog dialog;
    private String mode="menu";
    private int generation;

    ConnectPairing(MainActivity owner){this.owner=owner;}
    void mode(String id){
        mode=id==null?"menu":id;
        ConnectServer active=server;
        String next=mode;
        if(active!=null)worker.execute(()->active.changeMode(next));
    }
    void quiz(String data){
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
    void suspend(){
        ConnectServer saved=server==null?null:server.snapshot();
        stop();
        sleeping=saved;
    }
    void restore(){
        ConnectServer saved=sleeping;
        sleeping=null;
        if(saved==null || !saved.remembered())return;
        int ticket=++generation;
        worker.execute(()->{
            try{
                if(!localAddress().equals(saved.getHostname()))return;
                saved.start(12000,true);
                ui.post(()->{
                    if(ticket!=generation || owner.isDestroyed())new Thread(saved::stop).start();
                    else server=saved;
                });
            }catch(Exception e){saved.stop();}
        });
    }
    void show(){
        if(dialog!=null)return;
        int ticket=++generation;
        ConnectServer existing=server;
        worker.execute(()->{
            ConnectServer current=existing;
            try{
                if(current==null){
                    String page=new String(ContentStore.read(owner.getAssets().open("controller.html"),524288),UTF_8);
                    current=new ConnectServer(localAddress(),page,this);
                    current.start(12000,true);
                }
                ConnectServer active=current;
                Bitmap code=active.count()<4?bitmap(active.invite()):null;
                ui.post(()->{
                    if(ticket!=generation||owner.isDestroyed()){
                        if(existing==null)new Thread(active::stop).start();
                        return;
                    }
                    server=active;
                    active.mode=mode;
                    display(code);
                });
            }catch(Exception e){
                if(current!=null&&existing==null)current.stop();
                ui.post(()->{if(ticket==generation)toast("Tjek TV’ets Wi-Fi, og prøv igen.");});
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
        if(image!=null){
            ImageView qr=new ImageView(owner);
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
        TextView help=label(image==null?"Fire spillere er tilsluttet.":
            "Brug samme Wi-Fi som TV’et.\nScan koden med kameraet på din iPhone eller iPad, og åbn linket.\n\nKoden gælder i 2 minutter.",4*unit,Color.WHITE);
        help.setPadding(0,3*unit,0,4*unit);
        side.addView(help);
        LinearLayout actions=new LinearLayout(owner);
        side.addView(actions);
        TextView cancel=button("Tilbage",unit);
        cancel.setOnClickListener(v->d.dismiss());
        actions.addView(cancel);
        if(server.remembered()){
            TextView stop=button("Afbryd alle",unit);
            stop.setOnClickListener(v->{stop();toast("Forbindelser afbrudt");});
            actions.addView(stop);
        }
        d.setContentView(row);
        d.setOnDismissListener(ignored->{
            if(dialog!=d)return;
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
        sleeping=null;
        generation++;
        ConnectServer old=server;
        server=null;
        if(dialog!=null){dialog.dismiss();dialog=null;}
        if(old!=null)worker.execute(old::stop);
    }
    void destroy(){stop();ui.removeCallbacksAndMessages(null);worker.shutdown();}
}
