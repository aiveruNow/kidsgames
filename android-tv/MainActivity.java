package dk.kidsgames.tv.preview;

import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.util.*;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private WebView game;
    private boolean inMenu;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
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

    private WebResourceResponse asset(WebResourceRequest r) {
        String path = r.getUrl().getPath();
        if (r.getUrl().toString().startsWith(ORIGIN) && path!=null && !path.contains("..")) {
            try {
                String type=path.endsWith(".mp3")?"audio/mpeg":path.endsWith(".js")?"application/javascript":
                    path.endsWith(".css")?"text/css":"text/html";
                InputStream in=getAssets().open(path.substring(1));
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
                        if (menu && (target.equals(ORIGIN+"play") || target.equals(ORIGIN+"fps")))
                            launch(false, target.endsWith("/fps"));
                        else if (!menu && "/menu.html".equals(r.getUrl().getPath())) home();
                    });
                }
                return true;
            }
        });
        setContentView(w); w.requestFocus();
        w.loadUrl(menu ? ORIGIN+"catalog.html" : ORIGIN+"games/hej-banan/index.html?barn=ari&tv=1"+(debug?"&debug=1":""));
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k=e.getKeyCode();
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
