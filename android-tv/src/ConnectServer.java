package dk.kidsgames.tv.preview;

import fi.iki.elonen.NanoWSD;
import fi.iki.elonen.NanoWSD.WebSocketFrame.CloseCode;
import java.io.*;
import java.util.*;
import java.security.SecureRandom;
import java.util.concurrent.TimeUnit;

/** Local-only controller. One QR invitation per device, no filesystem or arbitrary key access. */
final class ConnectServer extends NanoWSD {
    interface Listener {
        void joined(ConnectServer server,int player);
        void input(ConnectServer server,int player,String action);
    }
    private final String page,host;
    private final Map<String,byte[]> remoteFiles=new HashMap<>();
    interface Assets { byte[] read(String file) throws IOException; }
    private final Listener listener;
    private final SecureRandom rng=new SecureRandom();
    private final Pad[] pads=new Pad[4];
    private final String[] resume=new String[4];
    interface Devices {
        String read(int slot);
        void save(int slot,String key);
    }
    private final Devices devices;
    static final int PORT=41783;
    private String invite;
    private long expiry;
    volatile String mode="menu";
    private volatile String quiz="null",layout="null";
    private volatile String[] own; // One private screen per player while a party game runs.
    void layouts(String[] values){own=values;syncLayouts();}
    void layout(String value){
        own=null;
        layout=value;
        syncLayouts();
    }
    private void syncLayouts(){
        Pad[] snapshot;
        synchronized(this){snapshot=pads.clone();}
        for(Pad pad:snapshot)if(pad!=null)pad.syncLayout();
    }
    // Called on the pairing worker, never block the TV's render thread on sockets.
    void changeMode(String next){
        mode=next;
        publish("null");
        Pad[] snapshot;
        synchronized(this){snapshot=pads.clone();}
        for(Pad pad:snapshot)if(pad!=null)pad.syncMode();
    }
    void publish(String data){
        quiz=data;
        Pad[] snapshot;
        synchronized(this){snapshot=pads.clone();}
        for(Pad pad:snapshot)if(pad!=null)pad.syncQuiz();
    }
    private static long now(){return TimeUnit.NANOSECONDS.toMillis(System.nanoTime());}
    private String secret(){
        byte[] bytes=new byte[18];
        rng.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
    ConnectServer(String host,String page,Listener listener,Devices devices,Assets assets) throws IOException{
        super(host,PORT);
        for(String file:new String[]{"manifest.webmanifest","remote-180.png","remote-192.png","remote-512.png"})
            remoteFiles.put("/"+file,assets.read(file));
        this.devices=devices;
        for(int i=0;i<4;i++)resume[i]=devices.read(i);
        this.host=host;
        this.page=page;
        this.listener=listener;
        setAsyncRunner(new DefaultAsyncRunner(){
            @Override public synchronized void exec(ClientHandler handler){
                if(getRunning().size()>=12)handler.close();
                else super.exec(handler);
            }
        });
    }
    synchronized boolean remembered(){return count()>0;}
    synchronized boolean paired(int i){return resume[i]!=null;}
    synchronized boolean connected(int i){return pads[i]!=null;}
    synchronized int reserveCloud(){
        cancelInvite();
        for(int i=0;i<4;i++)if(!paired(i))return i+1;
        return 0;
    }
    synchronized String remoteId(int i){
        return paired(i)&&resume[i].startsWith("rtc:")?resume[i].substring(4):null;
    }
    synchronized boolean hasCloud(){
        for(int i=0;i<4;i++)if(remoteId(i)!=null)return true;
        return false;
    }
    synchronized boolean registerCloud(int i,String id){
        if(i<0||i>=4||id==null||!id.matches("[0-9a-f-]{36}"))return false;
        if(paired(i))return id.equals(remoteId(i));
        resume[i]="rtc:"+id;
        devices.save(i,resume[i]);
        return true;
    }
    void forget(int i){
        Pad old;
        synchronized(this){
            devices.save(i,null);
            resume[i]=null;
            old=pads[i];
            pads[i]=null;
        }
        if(old!=null){
            listener.input(this,i+1,"release");
            try{old.send("forgotten");old.close(CloseCode.NormalClosure,"Removed",false);}
            catch(IOException ignored){}
        }
    }
    private String address(){return host+":"+getListeningPort();}
    synchronized String invite(){
        invite=secret();
        expiry=now()+120000;
        return "http://"+address()+"/#"+invite;
    }
    synchronized void cancelInvite(){invite=null;}
    synchronized int count(){
        int n=0;
        for(String key:resume)if(key!=null)n++;
        return n;
    }
    private int slot(String code){
        long time=now();
        for(int i=0;i<pads.length;i++)
            if(code.equals(resume[i]))return i;
        if(!code.equals(invite)||time>=expiry)return -1;
        for(int i=0;i<pads.length;i++)if(resume[i]==null)return i;
        return -1;
    }
    @Override public Response serve(IHTTPSession request){
        Map<String,String> headers=request.getHeaders();
        String path=request.getUri();
        if(request.getMethod()==Method.GET && address().equals(headers.get("host"))){
            if(!isWebsocketRequested(request)){
                if(path.equals("/apple-touch-icon.png")||path.equals("/apple-touch-icon-precomposed.png"))path="/remote-180.png";
                if(path.equals("/favicon.ico"))path="/remote-192.png";
                byte[] bytes=remoteFiles.get(path);
                if(bytes!=null){
                    String type=path.endsWith(".png")?"image/png":"application/manifest+json";
                    Response asset=newFixedLengthResponse(Response.Status.OK,type,new ByteArrayInputStream(bytes),bytes.length);
                    asset.addHeader("Cache-Control","no-cache");
                    asset.addHeader("X-Content-Type-Options","nosniff");
                    return asset;
                }
            }
            if(!isWebsocketRequested(request) && path.equals("/")){
                Response response=newFixedLengthResponse(Response.Status.OK,"text/html; charset=utf-8",page);
                response.addHeader("Cache-Control","no-store");
                response.addHeader("Referrer-Policy","no-referrer");
                response.addHeader("X-Frame-Options","DENY");
                response.addHeader("Content-Security-Policy","default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self'; connect-src ws://"+address()+"; frame-ancestors 'none'");
                return response;
            }
            if(isWebsocketRequested(request) && ("http://"+address()).equals(headers.get("origin")) &&
                    path.matches("/pad/[A-Za-z0-9_-]{24}")){
                synchronized(this){
                    if(slot(path.substring(5))>=0)return super.serve(request);
                }
            }
        }
        return newFixedLengthResponse(Response.Status.FORBIDDEN,MIME_PLAINTEXT,"Scan QR on TV");
    }
    @Override protected WebSocket openWebSocket(IHTTPSession request){return new Pad(request);}
    private final class Pad extends WebSocket {
        private int index=-1;
        private boolean ready;
        private String sent="null",sentLayout;
        synchronized void syncLayout(){
            if(!ready)return;
            String[] mine=own;
            String data=mine==null?layout:mine[index];
            if(data.equals(sentLayout))return;
            try{send("layout "+data);sentLayout=data;}catch(IOException e){release();}
        }
        synchronized void syncMode(){
            if(!ready)return;
            try{send("mode "+mode);}catch(IOException e){release();}
        }
        synchronized void syncQuiz(){
            String data=quiz;
            if(!ready||sent.equals(data))return;
            try{send("quiz "+data);sent=data;}catch(IOException e){release();}
        }
        private long period;
        private int events;
        Pad(IHTTPSession request){super(request);}
        @Override protected void onOpen(){
            String code=getHandshakeRequest().getUri().substring(5);
            String key="";
            boolean pairing=false;
            Pad previous=null;
            synchronized(ConnectServer.this){
                index=slot(code);
                if(index>=0){
                    pairing=code.equals(invite);
                    if(pairing){
                        invite=null;
                        resume[index]=secret();
                        devices.save(index,resume[index]);
                    }
                    key=resume[index];
                    previous=pads[index];
                    pads[index]=this;
                }
            }
            try{
                if(previous!=null){
                    listener.input(ConnectServer.this,index+1,"release");
                    try{previous.send("replaced");previous.close(CloseCode.NormalClosure,"Replaced",false);}
                    catch(IOException ignored){}
                }
                if(index<0){close(CloseCode.NormalClosure,"Expired",false);return;}
                send("ready "+(index+1)+" "+key+" "+mode);
                synchronized(this){ready=true;syncLayout();syncQuiz();}
                if(pairing)listener.joined(ConnectServer.this,index+1);
            }catch(IOException e){release();}
        }
        private void release(){
            synchronized(ConnectServer.this){
                if(index>=0&&pads[index]==this){
                    pads[index]=null;
                    listener.input(ConnectServer.this,index+1,"release");
                }
            }
        }
        @Override protected void onMessage(WebSocketFrame frame){
            synchronized(ConnectServer.this){if(index<0 || pads[index]!=this)return;}
            long time=now();
            if(time-period>=1000){period=time;events=0;}
            if(++events>40)return;
            String action=frame.getTextPayload();
            if(action==null||action.length()>24)return;
            if(!"menu".equals(mode) && action.matches("p[0-9]{1,14}:[0-9]{1,2}")){
                listener.input(ConnectServer.this,index+1,action);
                return;
            }
            if("hej-banan".equals(mode) && action.matches("q[0-9]{1,14}:[0-3rs]")){
                listener.input(ConnectServer.this,index+1,action);
                return;
            }
            switch(action){
                case "ping":
                    try{send("mode "+mode);}catch(IOException e){release();}
                    break;
                case "up":case "down":case "left":case "right":case "ok":case "back":case "release":
                    listener.input(ConnectServer.this,index+1,action);
            }
        }
        @Override protected void onPong(WebSocketFrame frame){}
        @Override protected void onException(IOException error){release();}
        @Override protected void onClose(CloseCode code,String reason,boolean remote){release();}
    }
}
