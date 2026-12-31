package dk.kidsgames.tv.preview;

import android.app.Activity;
import android.widget.Toast;
import android.os.Bundle;
import android.content.pm.PackageInstaller;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.util.*;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private WebView game;
    private boolean inMenu;
    private boolean firstLaunch;
    private ConnectPairing connect;
    private int holding;
    private final Runnable release=()->releaseOK();
    private void sendKey(int code,int action){
        if(game!=null)game.dispatchKeyEvent(new KeyEvent(action,code));
    }
    private void releaseOK(){
        if(holding==0)return;
        holding=0;
        if(game!=null)game.removeCallbacks(release);
        sendKey(KeyEvent.KEYCODE_ENTER,KeyEvent.ACTION_UP);
    }
    void controllerKey(int player,String action){
        if(game==null)return;
        if(action.equals("release")){if(holding==player)releaseOK();return;}
        if(!hasWindowFocus()&&!(connect.open()&&action.startsWith("p"))||busy||isFinishing())return;
        if(action.startsWith("p")){
            game.evaluateJavascript("window.KuttiController && window.KuttiController.press("+org.json.JSONObject.quote(action)+","+player+")",null);
            return;
        }
        if(action.startsWith("q")){
            game.evaluateJavascript("window.kuttiAnswer && window.kuttiAnswer("+org.json.JSONObject.quote(action)+")",null);
            return;
        }
        int code;
        switch(action){
            case "back":
                releaseOK();
                if(inMenu)game.evaluateJavascript("window.closeCategory && window.closeCategory()",null);
                else onBackPressed();
                return;
            case "ok":
                releaseOK();
                holding=player;
                sendKey(KeyEvent.KEYCODE_ENTER,KeyEvent.ACTION_DOWN);
                game.postDelayed(release,2500);
                return;
            case "left":code=KeyEvent.KEYCODE_DPAD_LEFT;break;
            case "right":code=KeyEvent.KEYCODE_DPAD_RIGHT;break;
            case "up":code=KeyEvent.KEYCODE_DPAD_UP;break;
            case "down":code=KeyEvent.KEYCODE_DPAD_DOWN;break;
            default:return;
        }
        sendKey(code,KeyEvent.ACTION_DOWN);
        sendKey(code,KeyEvent.ACTION_UP);
    }
    private final VideoFeed feed=new VideoFeed();
    private String lastGame="";
    private GameStore packages;
    private static final int PICK_GAME=219;
    private void updateMenu(){
        if(busy)return;
        new UpdateDialog(this).heading("Opdater KuttiPlay")
            .message("Vælg hele appen eller ét spil.")
            .negative("Tilbage",null).neutral("Spilpakker",(d,i)->packageMenu())
            .positive("App og menu",(d,i)->checkUpdate()).open();
    }
    private void packageMenu(){
        String[] ids=packages.ids();
        UpdateDialog dialog=new UpdateDialog(this).heading("Spilpakker")
            .message("Vælg en signeret .kpg-fil fra TV’et eller USB.")
            .positive("Vælg fil",(d,i)->pickGame());
        if(ids.length>0)dialog.negative("Mine spil",(d,i)->{
            String[] labels=new String[ids.length];
            for(int j=0;j<ids.length;j++)labels[j]=packages.label(ids[j]);
            new android.app.AlertDialog.Builder(this).setTitle("Mine spil").setItems(labels,(list,n)->manage(ids[n])).show();
        });
        String demo=packages.route("skriv-svaret");
        String asset=demo==null?"demo1.kpg":"demo2.kpg";
        try(InputStream ignored=getAssets().open(asset)){
            if(demo==null||demo.endsWith("v=1.0.0"))
                dialog.neutral(demo==null?"Installér demo":"Opdatér demo",(d,i)->change(()->{
                    try(InputStream input=getAssets().open(asset)){return packages.install(input);}
                }));
        }catch(IOException ignored){}
        dialog.open();
    }
    private void manage(String id){
        try{
            boolean previous=packages.hasPrevious(id);
            new UpdateDialog(this).heading(packages.label(id))
                .message(previous?"Vil du gå tilbage til den forrige version?":"Vil du fjerne spillet fra menuen?")
                .negative("Tilbage",null).positive(previous?"Gendan":"Fjern",(d,i)->change(()->{
                    packages.rollback(id);
                    return previous?packages.label(id):"Spillet er fjernet";
                })).open();
        }catch(Exception e){notice("Kunne ikke læse versionen.");}
    }
    private void pickGame(){
        android.content.Intent intent=new android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(android.content.Intent.CATEGORY_OPENABLE).setType("*/*");
        try{startActivityForResult(intent,PICK_GAME);}
        catch(android.content.ActivityNotFoundException e){notice("TV’et mangler en filvælger.");}
    }
    @Override protected void onActivityResult(int request,int result,android.content.Intent data){
        super.onActivityResult(request,result,data);
        if(request!=PICK_GAME||result!=RESULT_OK||data==null||data.getData()==null||!inMenu)return;
        android.net.Uri uri=data.getData();
        if(!"content".equals(uri.getScheme())){notice("Vælg en lokal spilpakke.");return;}
        change(()->{
            try(InputStream input=getContentResolver().openInputStream(uri)){return packages.install(input);}
        });
    }
    private void change(java.util.concurrent.Callable<String> operation){
        if(busy)return;
        busy=true;
        UpdateDialog progress=new UpdateDialog(this).heading("Kontrollerer spillet").loading().open();
        new Thread(()->{
            String result;
            try{result=operation.call();}
            catch(Exception e){android.util.Log.w("KuttiPlay","Game change failed",e);result=null;}
            String label=result;
            runOnUiThread(()->{
                busy=false;
                if(isDestroyed()||isFinishing())return;
                progress.dismiss();
                if(label!=null){home();notice(label);}
                else new UpdateDialog(this).heading("Spillet blev ikke ændret")
                    .message("Tjek filen, signaturen og versionsnummeret. Brug en nyere version til opdatering.")
                    .positive("OK",null).open();
            });
        }).start();
    }
    private ContentStore store;
    private boolean busy;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        connect=new ConnectPairing(this);
        firstLaunch=state==null;
        try {
            packages=new GameStore(new File(getFilesDir(),"games-v1"),new org.json.JSONObject(
                new String(ContentStore.read(getAssets().open(Catalog.FILE),Catalog.MAX_BYTES),"UTF-8")).getJSONArray("games"));
            store=new ContentStore(new File(getFilesDir(),"content-16"),getAssets().open("bundled.json"),
                ContentStore.read(getAssets().open(Catalog.FILE),Catalog.MAX_BYTES));
            // Content saved by an older app would otherwise hide the newer copy in this one.
            android.content.SharedPreferences prefs=getSharedPreferences("app",MODE_PRIVATE);
            if(prefs.getInt("version",0)!=version()){
                store.reset();
                prefs.edit().putInt("version",version()).apply();
            }
        } catch(Exception e) { android.util.Log.w("KuttiPlay","Using bundled content",e); }
        android.content.IntentFilter filter=new android.content.IntentFilter(installAction());
        if(android.os.Build.VERSION.SDK_INT>=33)registerReceiver(installResult,filter,RECEIVER_NOT_EXPORTED);
        else registerReceiver(installResult,filter,null,null);
        home();
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        }
    }

    private void home() { launch(null); }
    @Override protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if(intent.hasCategory(android.content.Intent.CATEGORY_HOME)){
            lastGame="";
            home();
        }
    }
    private void setting(String name) {
        if(name.equals("home"))openSettings(android.provider.Settings.ACTION_HOME_SETTINGS);
        else if(name.equals("android"))openSettings(android.provider.Settings.ACTION_SETTINGS);
        else if(name.equals("google")){
            android.content.Intent google=new android.content.Intent(android.content.Intent.ACTION_MAIN).addCategory(android.content.Intent.CATEGORY_HOME).setPackage("com.google.android.apps.tv.launcherx");
            try{startActivity(google);}catch(android.content.ActivityNotFoundException e){openSettings(android.provider.Settings.ACTION_HOME_SETTINGS);}
        }
    }

    private void openSettings(String action){
        try{startActivity(new android.content.Intent(action));}
        catch(android.content.ActivityNotFoundException e){notice("Indstillingen findes ikke på denne enhed.");}
    }

    private void notice(String text) { Toast.makeText(this,text,Toast.LENGTH_LONG).show(); }
    private int version() throws android.content.pm.PackageManager.NameNotFoundException {
        return getPackageManager().getPackageInfo(getPackageName(),0).versionCode;
    }
    private String versionName(){
        try{return getPackageManager().getPackageInfo(getPackageName(),0).versionName;}
        catch(android.content.pm.PackageManager.NameNotFoundException e){return "";}
    }
    private String installAction(){return getPackageName()+".INSTALL";}
    private UpdateDialog installing;
    private volatile int installSession=-1;
    private final android.content.BroadcastReceiver installResult=new android.content.BroadcastReceiver(){
        @Override public void onReceive(android.content.Context context,android.content.Intent result){
            // Before Android 13 other apps can send this action too, so only react to our own session.
            if(installSession<0 || result.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,-1)!=installSession)return;
            int status=result.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
            if(installing!=null){installing.dismiss();installing=null;}
            busy=false;
            if(status==PackageInstaller.STATUS_PENDING_USER_ACTION){
                android.content.Intent confirm=result.getParcelableExtra(android.content.Intent.EXTRA_INTENT);
                try{startActivity(confirm);}catch(RuntimeException e){appFailed(e);}
                return;
            }
            installSession=-1;
            if(status!=PackageInstaller.STATUS_SUCCESS && status!=PackageInstaller.STATUS_FAILURE_ABORTED)
                appFailed(new IOException(status+" "+result.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)));
        }
    };
    private void appFailed(Exception error){
        android.util.Log.w("KuttiPlay","App update failed",error);
        if(isFinishing() || isDestroyed())return;
        new UpdateDialog(this).icon("!").heading("Appen blev ikke opdateret")
            .message("Du kan stadig bruge den version, du har. Prøv igen senere.").positive("OK",null).open();
    }
    private void installApp(AppUpdate update){
        if(!getPackageManager().canRequestPackageInstalls()){
            new UpdateDialog(this).heading("Giv tilladelse først")
                .message("Slå KuttiPlay til på næste skærm. Gå så tilbage, og vælg Opdater igen.")
                .negative("Annuller",null).positive("Fortsæt",(d,i)->{
                    try{startActivity(new android.content.Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        android.net.Uri.parse("package:"+getPackageName())));}
                    catch(android.content.ActivityNotFoundException e){openSettings(android.provider.Settings.ACTION_SETTINGS);}
                }).open();
            return;
        }
        busy=true;
        installing=new UpdateDialog(this).heading("Henter ny app").message("Det kan tage et par minutter …").loading().open();
        new Thread(()->{
            PackageInstaller installer=getPackageManager().getPackageInstaller();
            int id=-1;
            try{
                for(PackageInstaller.SessionInfo old:installer.getMySessions())installer.abandonSession(old.getSessionId());
                PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(getPackageName());
                params.setSize(update.bytes);
                id=installer.createSession(params);
                try(PackageInstaller.Session session=installer.openSession(id)){
                    try(OutputStream out=session.openWrite("KuttiPlay",0,update.bytes)){
                        update.download(out);
                        session.fsync(out);
                    }
                    installSession=id;
                    int flags=android.app.PendingIntent.FLAG_UPDATE_CURRENT;
                    if(android.os.Build.VERSION.SDK_INT>=31)flags|=android.app.PendingIntent.FLAG_MUTABLE;
                    session.commit(android.app.PendingIntent.getBroadcast(this,id,
                        new android.content.Intent(installAction()).setPackage(getPackageName()),flags).getIntentSender());
                }
            }catch(Exception error){
                installSession=-1;
                if(id>=0)try{installer.abandonSession(id);}catch(RuntimeException ignored){ }
                runOnUiThread(()->{
                    busy=false;
                    if(installing!=null){installing.dismiss();installing=null;}
                    appFailed(error);
                });
            }
        }).start();
    }
    private void checkUpdate() {
        if (busy) return;
        busy=true;
        UpdateDialog loading=new UpdateDialog(this).heading("Tjekker for nyt")
            .message("Ser efter en ny version af appen …").loading().open();
        new Thread(()->{
            AppUpdate found=null;
            boolean failed=false;
            try{found=AppUpdate.check(version());}
            catch(Exception e){failed=true;android.util.Log.w("KuttiPlay","App check failed",e);}
            AppUpdate update=found;
            boolean unknown=failed;
            runOnUiThread(()->{
                busy=false;
                if(isFinishing() || isDestroyed())return;
                loading.dismiss();
                if(update==null){
                    if(unknown)notice("Kunne ikke tjekke, om der er en ny app. Prøv igen senere.");
                    checkContent();
                    return;
                }
                new UpdateDialog(this).heading("Ny version af KuttiPlay")
                    .message(Math.max(1,update.bytes/1048576)+" MB. Nye spil og menu følger med.\nDu beholder dine stjerner.")
                    .negative("Senere",(d,i)->checkContent()).positive("Installér",(d,i)->installApp(update)).open();
            });
        }).start();
    }
    private void checkContent() {
        if (busy) return;
        if (store==null) { notice("Opdatering er ikke tilgængelig. Prøv at genstarte appen."); return; }
        busy=true;
        UpdateDialog loading=new UpdateDialog(this).heading("Tjekker for nyt")
            .message("Henter fillisten fra GitHub …").loading().open();
        new Thread(()->{
            try {
                ContentStore.Plan plan=store.check();
                runOnUiThread(()->{
                    busy=false;
                    if(isFinishing() || isDestroyed()) return;
                    loading.dismiss();
                    boolean same=plan.changed.isEmpty();
                    UpdateDialog dialog=new UpdateDialog(this).heading("Opdater spil og menu");
                    if(same) dialog.icon("✓").heading("Alt er opdateret").message("Du har det nyeste indhold.").positive("OK",null);
                    else dialog.message(plan.changed.size()+(plan.changed.size()==1?" fil":" filer")+"  ·  "+
                        Math.max(1,(plan.bytes+1023)/1024)+" KB\nDu beholder dine stjerner.")
                        .negative("Annuller",null).positive("Opdater",(d,i)->install(plan));
                    if(store.updated()) dialog.neutral("Gendan",(d,i)->restore());
                    dialog.open();
                });
            } catch(Exception error) { failed(loading,error); }
        }).start();
    }
    private void restore() {
        new UpdateDialog(this).heading("Gendan indhold?")
          .message("Brug spillet og menuen fra den installerede app. Du beholder dine stjerner.")
          .negative("Annuller",null).positive("Gendan",(d,i)->{
              try { store.reset(); home(); } catch(IOException e) { notice("Kunne ikke gendanne."); }
          }).open();
    }
    private void failed(UpdateDialog loading, Exception error) {
        android.util.Log.w("KuttiPlay","Update failed",error);
        runOnUiThread(()->{
            busy=false;
            if(isFinishing() || isDestroyed()) return;
            loading.dismiss();
            UpdateDialog dialog=new UpdateDialog(this).icon("!").heading("Kunne ikke opdatere")
                .message("Det nuværende spil er stadig klar. Tjek nettet, og prøv igen senere.")
                .positive("OK",null);
            if(store.updated()) dialog.neutral("Gendan",(d,i)->restore());
            dialog.open();
        });
    }
    private void install(ContentStore.Plan plan) {
        busy=true;
        UpdateDialog progress=new UpdateDialog(this).heading("Opdaterer")
            .message("Henter og kontrollerer spilfiler …").loading().open();
        new Thread(()->{
            try {
                store.install(plan);
                runOnUiThread(()->{
                    busy=false;
                    if(isFinishing() || isDestroyed()) return;
                    progress.dismiss(); home(); notice("Indholdet er opdateret.");
                });
            } catch(Exception error) { failed(progress,error); }
        }).start();
    }

    private WebResourceResponse asset(WebResourceRequest r,boolean menu) {
        String path = r.getUrl().getPath();
        if (r.getUrl().toString().startsWith(ORIGIN) && path!=null && !path.contains("..")) {
            try {
                if(menu && path.startsWith("/feed/") && store.channel(path.substring(6))){
                    try{
                        byte[] json=feed.load(path.substring(6));
                        return new WebResourceResponse("application/json","UTF-8",200,"OK",
                            Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(json));
                    }catch(Exception e){throw new IOException(e);}
                }
                String type=path.endsWith(".mp3")?"audio/mpeg":path.endsWith(".js")?"application/javascript":
                    path.endsWith(".css")?"text/css":"text/html";
                String name=path.substring(1);
                if (name.endsWith(".png")) type="image/png";
                if (name.endsWith(".webp")) type="image/webp";
                if (name.endsWith(".svg")) type="image/svg+xml";
                if(name.endsWith(".json"))type="application/json";
                if(name.endsWith(".jpg")||name.endsWith(".jpeg"))type="image/jpeg";
                if(name.endsWith(".woff2"))type="font/woff2";
                if(name.endsWith(".wav"))type="audio/wav";
                if(name.endsWith(".ogg"))type="audio/ogg";
                InputStream in="shared/kuttiplay.js".equals(name)?getAssets().open(name):packages.open(name);
                if(in==null)in=store.open(name,getAssets()::open);
                if(menu&&Catalog.FILE.equals(name)){
                    try{
                        org.json.JSONObject catalog=new org.json.JSONObject(new String(ContentStore.read(in,Catalog.MAX_BYTES),"UTF-8"));
                        packages.append(catalog.getJSONArray("games"));
                        in=new ByteArrayInputStream(catalog.toString().getBytes("UTF-8"));
                    }catch(org.json.JSONException e){throw new IOException(e);}
                }
                if (!type.startsWith("audio/")) return new WebResourceResponse(type,"UTF-8",in);
                int length=in.available();
                Map<String,String> headers=new HashMap<>();
                headers.put("Accept-Ranges","bytes");
                String range=r.getRequestHeaders().get("Range");
                int start=0;
                if(range!=null && range.matches("bytes=[0-9]{1,9}-")) {
                    start=Integer.parseInt(range.substring(6,range.length()-1));
                    if(start>=length || in.skip(start)!=start) { in.close(); throw new IOException(); }
                    headers.put("Content-Range","bytes "+start+"-"+(length-1)+"/"+length);
                }
                headers.put("Content-Length",String.valueOf(length-start));
                boolean partial=headers.containsKey("Content-Range");
                return new WebResourceResponse(type,null,partial?206:200,partial?"Partial Content":"OK",headers,in);
            } catch(IOException ignored) { }
        }
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,null);
    }
    private void launch(String id) {
        if(store==null){notice("Kunne ikke åbne spilbiblioteket.");finish();return;}
        boolean menu=id==null;
        String page=menu?Catalog.HOME+"?connect=1&videos=1&console=2&intro="+(firstLaunch?"1":"0")+"&last="+lastGame+"&app="+versionName():store.route(id);
        if(!menu&&packages.route(id)!=null)page=packages.route(id);
        firstLaunch=false;
        if(page==null){notice("Spillet er ikke tilgængeligt.");return;}
        if(!menu)lastGame=id;
        dispose();
        inMenu = menu;
        connect.mode(id);
        WebView w = new WebView(this); game=w;
        if(!menu)w.addJavascriptInterface(new Object(){
            @JavascriptInterface public String connected(){return connect.connected();}
            /** The game begins, so Connect must not cover it. */
            @JavascriptInterface public void playing(){runOnUiThread(()->{if(game==w)connect.close();});}
            @JavascriptInterface public void players(String data){
                if(data==null||data.length()>1000000)return;
                String[] own=new String[4];
                try{
                    org.json.JSONArray list=new org.json.JSONArray(data);
                    for(int i=0;i<4;i++){
                        own[i]=list.isNull(i)?"null":list.getString(i);
                        if(own[i].length()>250000)return;
                    }
                }catch(org.json.JSONException e){return;}
                runOnUiThread(()->{if(game==w)connect.layouts(own);});
            }
            @JavascriptInterface public void layout(String data){
                if(data==null||data.length()>16384)return;
                runOnUiThread(()->{if(game==w)connect.layout(data);});
            }
        },"KuttiRemote");
        if("hej-banan".equals(id))w.addJavascriptInterface(new Object(){
            @JavascriptInterface public void jumping(boolean enabled){
                runOnUiThread(()->{if(game==w)connect.mode(enabled?"hej-banan:hop":"hej-banan");});
            }
            @JavascriptInterface public void showQuiz(String data){
                if(data==null||data.length()>262144)return;
                runOnUiThread(()->{if(game==w)connect.quiz(data);});
            }
        },"KuttiPad");
        w.setBackgroundColor(0xff080e17);
        WebSettings s=w.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false); s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        w.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if(menu && r.getUrl().toString().matches("https://i[.]ytimg[.]com/vi/[a-zA-Z0-9_-]{11}/mqdefault[.]jpg"))return null;
                return asset(r,menu);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.isForMainFrame()) {
                    String target = r.getUrl().toString();
                    v.post(() -> {
                        if (game != v || busy) return;
                        if (menu && target.startsWith(ORIGIN+"settings/")) setting(target.substring((ORIGIN+"settings/").length()));
                        else if (menu && target.equals(ORIGIN+"update")) updateMenu();
                        else if(menu && target.equals(ORIGIN+"connect"))connect.show();
                        else if(menu && target.startsWith(ORIGIN+"watch/")){
                            String[] parts=target.substring((ORIGIN+"watch/").length()).split("/");
                            if(parts.length==2 && store.channel(parts[0]) && feed.contains(parts[0],parts[1]))
                                startActivity(new android.content.Intent(MainActivity.this,VideoActivity.class).putExtra("id",parts[1]));
                            else notice("Videoen er ikke tilgængelig. Åbn forsiden igen.");
                        }
                        else if(menu && target.startsWith(ORIGIN+"play/"))
                            launch(target.substring((ORIGIN+"play/").length()));
                        else if(!menu && target.equals(ORIGIN+"connect"))connect.show();
                        else if(!menu && (target.equals(ORIGIN+"home") || "/menu.html".equals(r.getUrl().getPath()))) home();
                    });
                }
                return true;
            }
        });
        setContentView(w); w.requestFocus();
        w.loadUrl(ORIGIN+page);
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k=e.getKeyCode();
        if (inMenu && !busy && k==KeyEvent.KEYCODE_MENU) {
            if(e.getAction()==KeyEvent.ACTION_UP) game.evaluateJavascript("window.openMenu && window.openMenu()",null);
            return true;
        }
        if(game!=null && (k==KeyEvent.KEYCODE_DPAD_CENTER || k==KeyEvent.KEYCODE_BUTTON_A)) {
            return super.dispatchKeyEvent(new KeyEvent(e.getDownTime(),e.getEventTime(),e.getAction(),
                KeyEvent.KEYCODE_ENTER,e.getRepeatCount(),e.getMetaState(),e.getDeviceId(),e.getScanCode(),e.getFlags(),e.getSource()));
        }
        return super.dispatchKeyEvent(e);
    }
    @Override public void onBackPressed() {
        WebView w=game;
        if(w==null) { super.onBackPressed(); return; }
        if (inMenu) {
            w.evaluateJavascript("window.closeCategory && window.closeCategory()",
                result -> { if (game == w && !"true".equals(result)) finish(); });
            return;
        }
        w.evaluateJavascript("window.tvBack && window.tvBack()",
            result->{if(w==game && !"true".equals(result))home();});
    }
    private void dispose() {
        releaseOK();
        if(game!=null) { WebView old=game; game=null;
            if(old.getParent() instanceof ViewGroup)((ViewGroup)old.getParent()).removeView(old);
            old.destroy(); }
    }
    @Override protected void onPause(){if(game!=null)game.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(game!=null)game.onResume();}
    @Override protected void onStart(){super.onStart();connect.restore();}
    @Override protected void onStop(){releaseOK();connect.suspend();super.onStop();}
    @Override protected void onDestroy(){unregisterReceiver(installResult);if(installing!=null)installing.dismiss();connect.destroy();dispose();super.onDestroy();}
}
