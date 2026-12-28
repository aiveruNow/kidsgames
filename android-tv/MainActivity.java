package dk.kidsgames.tv.preview;

import android.app.Activity;
import android.widget.Toast;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.util.*;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private WebView game;
    private boolean inMenu;
    private String princess = "";
    private static final String GAMES = "laer-tallene|find-tallet|hvor-mange|smykkeskrinet";
    private ContentStore store;
    private boolean busy;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            store=new ContentStore(new File(getFilesDir(),"content-6"),getAssets().open("bundled.json"));
        } catch(Exception e) { android.util.Log.w("Kidsgames","Using bundled content",e); }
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

    private void home() { launch(true, false); }

    private void notice(String text) { Toast.makeText(this,text,Toast.LENGTH_LONG).show(); }
    private void checkUpdate() {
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
        android.util.Log.w("Kidsgames","Update failed",error);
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

    private WebResourceResponse asset(WebResourceRequest r) {
        String path = r.getUrl().getPath();
        if (r.getUrl().toString().startsWith(ORIGIN) && path!=null && !path.contains("..")) {
            try {
                String type=path.endsWith(".mp3")?"audio/mpeg":path.endsWith(".js")?"application/javascript":
                    path.endsWith(".css")?"text/css":"text/html";
                String name=path.substring(1);
                if (name.endsWith(".png")) type="image/png";
                if (name.endsWith(".webp")) type="image/webp";
                if (name.endsWith(".svg")) type="image/svg+xml";
                InputStream in=store==null?null:store.override(name);
                if(in==null) in=getAssets().open(name);
                if (name.startsWith("games/prinsesse-") && name.endsWith("/index.html")) {
                    String html=new String(ContentStore.read(in,1024*1024),"UTF-8");
                    in=new ByteArrayInputStream(html.replace("</body>","<script src='../../riyana.js'></script></body>").getBytes("UTF-8"));
                }
                if (!type.equals("audio/mpeg")) return new WebResourceResponse(type,"UTF-8",in);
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
    private void launch(boolean menu, boolean debug) {
        dispose();
        inMenu = menu;
        WebView w = new WebView(this); game=w;
        w.setBackgroundColor(0xff05222d);
        WebSettings s=w.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false); s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        w.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return asset(r);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.isForMainFrame()) {
                    String target = r.getUrl().toString();
                    v.post(() -> {
                        if (game != v) return;
                        if (menu && target.equals(ORIGIN+"update")) checkUpdate();
                        else if (menu && target.startsWith(ORIGIN+"riyana/") &&
                                 target.substring((ORIGIN+"riyana/").length()).matches(GAMES)) {
                            princess=r.getUrl().getLastPathSegment();
                            launch(false,false);
                        }
                        else if (menu && (target.equals(ORIGIN+"play") || target.equals(ORIGIN+"fps"))) {
                            princess="";
                            launch(false, target.endsWith("/fps"));
                        } else if (!menu && "/menu.html".equals(r.getUrl().getPath())) home();
                    });
                }
                return true;
            }
        });
        setContentView(w); w.requestFocus();
        w.loadUrl(menu ? ORIGIN+"catalog.html?riyana="+princess :
            !princess.isEmpty() ? ORIGIN+"games/prinsesse-"+princess+"/index.html?barn=riyana&tv=1&start=1" : ORIGIN+"games/hej-banan/index.html?barn=ari&tv=1"+(debug?"&debug=1":""));
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k=e.getKeyCode();
        if (inMenu && !busy && store!=null && store.updated() && k==KeyEvent.KEYCODE_MENU) {
            if(e.getAction()==KeyEvent.ACTION_UP) restore();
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
        if (!princess.isEmpty()) {
            w.evaluateJavascript("window.riyanaBack && window.riyanaBack()",
                result->{if(w==game && !"true".equals(result))home();});
            return;
        }
        w.evaluateJavascript("(()=>{const q=s=>document.querySelector(s);"+
            "if(q('.tb-panel:not([hidden])')){Topbar.closeMenu();return true;}"+
            "if(q('#quiz:not([hidden])')){q('#playBack').click();return true;}"+
            "if(q('#home:not([hidden])')&&!q('.overlay:not([hidden])'))return false;"+
            "return !document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));})()",
            result->{if(w==game && !"true".equals(result))home();});
    }
    private void dispose() {
        if(game!=null) { WebView old=game; game=null;
            if(old.getParent() instanceof ViewGroup)((ViewGroup)old.getParent()).removeView(old);
            old.destroy(); }
    }
    @Override protected void onPause(){if(game!=null)game.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(game!=null)game.onResume();}
    @Override protected void onDestroy(){dispose();super.onDestroy();}
}
