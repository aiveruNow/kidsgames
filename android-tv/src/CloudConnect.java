package dk.kidsgames.tv.preview;

import android.content.*;
import android.view.*;
import android.webkit.*;
import android.util.Base64;
import org.json.JSONObject;
import java.security.SecureRandom;
import static java.nio.charset.StandardCharsets.UTF_8;

// Isolate WebRTC from games and downloaded menus. Only bundled code can call Bridge17.
final class CloudConnect {
    private final MainActivity owner;
    private final ConnectPairing pairing;
    final ConnectServer server;
    private final WebView view;
    private final String secret;
    private boolean ready;
    private volatile boolean closed;
    private String code;
    private int slot;
    final boolean[] online=new boolean[4];
    private static String random(){
        byte[] bytes=new byte[18];
        new SecureRandom().nextBytes(bytes);
        return Base64.encodeToString(bytes,Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING);
    }
    CloudConnect(MainActivity a,ConnectPairing p,ConnectServer s)throws Exception{
        owner=a;pairing=p;server=s;
        SharedPreferences store=a.getSharedPreferences("kp_cloud",Context.MODE_PRIVATE);
        secret=store.getString("secret",random());
        store.edit().putString("secret",secret).apply();
        String script=new String(ContentStore.read(a.getAssets().open("cloud.js"),65536),UTF_8);
        view=new WebView(a);
        view.setFocusable(false);
        view.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        view.setAlpha(0.01f);
        WebSettings settings=view.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);
        view.addJavascriptInterface(this,"Bridge17");
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
            @Override public void onPageFinished(WebView w,String url){
                if(closed||ready)return;
                ready=true;
                js("init("+q(secret)+","+server.hasCloud()+")");
                pairing.syncCloud();
                if(code!=null)request();
            }
        });
        ((ViewGroup)a.getWindow().getDecorView()).addView(view,new ViewGroup.LayoutParams(1,1));
        view.loadDataWithBaseURL("https://appassets.androidplatform.net/",
            "<!doctype html><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; connect-src https://mewpcmyjctmfbleljxkd.supabase.co\"><script>"+script+"</script>",
            "text/html","UTF-8",null);
    }
    private static String q(String x){return JSONObject.quote(x);}
    private void js(String expr){if(ready&&!closed)view.evaluateJavascript("TV17."+expr,null);}
    void update(String type,String data){js("update("+q(type)+","+q(data)+")");}
    void open(int player){code=random();slot=player;if(ready)request();}
    private void request(){js("open("+q(code)+","+slot+")");}
    void cancel(){code=null;js("cancel()");}
    void forget(int i){js("forget("+(i+1)+","+q(server.remoteId(i))+")");}
    void stop(){
        closed=true;
        ((ViewGroup)view.getParent()).removeView(view);
        view.destroy();
    }
    private void post(Runnable action){owner.runOnUiThread(()->{if(!closed)action.run();});}
    @JavascriptInterface public boolean accept(int n,String id){
        return !closed&&server.registerCloud(n-1,id);
    }
    @JavascriptInterface public void show(String value){showPin(value,"");}
    @JavascriptInterface public void showPin(String value,String pin){
        post(()->{if(value.equals(code))pairing.cloudReady(value,pin);});
    }
    @JavascriptInterface public void failed(){post(()->pairing.cloudError());}
    @JavascriptInterface public void forgot(int n,String id){
        post(()->{
            if(n>=1&&n<=4&&id.equals(server.remoteId(n-1))){
                server.forget(n-1);
                pairing.removed(n);
            }
        });
    }
    @JavascriptInterface public void input(int n,String action){
        if(!closed&&n>=1&&n<=4&&server.remoteId(n-1)!=null&&action!=null&&action.length()<=24
          &&action.matches("up|down|left|right|ok|back|release|p[0-9]{1,14}:[0-9]{1,2}|q[0-9]{1,14}:[0-3rs]"))
            pairing.input(server,n,action);
    }
    @JavascriptInterface public void status(int n,boolean up){
        post(()->{
            if(n<1||n>4)return;
            online[n-1]=up;
            if(up)pairing.joined(server,n);
        });
    }
}
