package dk.kidsgames.tv.preview;

import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import java.io.*;
import java.util.*;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private WebView game;
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        home();
    }
    private void label(LinearLayout root, String text, int size, int color) {
        TextView t = new TextView(this);
        t.setText(text); t.setTextSize(size); t.setTextColor(color);
        t.setGravity(Gravity.CENTER); t.setPadding(0,0,0,dp(9)); root.addView(t);
    }
    private void home() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL); root.setGravity(Gravity.CENTER);
        root.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xff09573f,0xff05222d}));
        label(root,"K I D S G A M E S    /    T V",14,0xff9ef7ca);
        label(root,"Hej Banan",46,0xffffdf54);
        label(root,"Sving fra træ til træ i junglen",18,Color.WHITE);
        for (int i=0; i<2; i++) {
            boolean debug = i==1;
            Button b = new Button(this);
            b.setText(debug ? "Spil med FPS" : "Spil");
            b.setAllCaps(false); b.setTextSize(18);
            b.setOnFocusChangeListener((v,focus)->paint(b,focus));
            paint(b,false);
            b.setOnClickListener(v->launch(debug));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(274),dp(48));
            lp.topMargin=dp(12); root.addView(b,lp);
        }
        label(root,"\nPile vælger   •   OK hopper   •   Tilbage går tilbage",14,0xffc7eadc);
        setContentView(root); root.getChildAt(3).requestFocus();
        dispose();
    }
    private void paint(Button b,boolean focus) {
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(24)); bg.setColor(focus?0xffffdf54:0xff18564f);
        b.setBackground(bg); b.setTextColor(focus?0xff092c26:Color.WHITE);
    }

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
    private void launch(boolean debug) {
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
                if(r.isForMainFrame() && "/menu.html".equals(r.getUrl().getPath())) v.post(()->{if(game==v)home();});
                return true;
            }
        });
        setContentView(w); w.requestFocus();
        w.loadUrl(ORIGIN+"games/hej-banan/index.html?barn=ari&tv=1"+(debug?"&debug=1":""));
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
