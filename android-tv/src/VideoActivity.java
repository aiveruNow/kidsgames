package dk.kidsgames.tv.preview;

import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import java.io.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Isolated online player. No native JS interface or access to game assets. */
public final class VideoActivity extends Activity {
    private WebView web;
    private String page;

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        String id=getIntent().getStringExtra("id");
        if(id==null||!id.matches("[A-Za-z0-9_-]{11}")){finish();return;}
        try{
            page=new String(ContentStore.read(getAssets().open("player.html"),65536),UTF_8).replace("__VIDEO_ID__",id);
        }catch(IOException error){finish();return;}
        web=new WebView(this);
        web.setBackgroundColor(0xff080e17);
        WebSettings settings=web.getSettings();
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                if(!request.isForMainFrame())return !"https".equals(request.getUrl().getScheme());
                if("https://retry.invalid/".equals(request.getUrl().toString()))view.post(()->load());
                return true;
            }
        });
        setContentView(web);
        load();
    }
    private void load(){
        if(web!=null)web.loadDataWithBaseURL("https://"+getPackageName()+"/",page,"text/html","UTF-8",null);
    }
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(focused)getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
    }
    private void command(String key){
        if(web!=null)web.evaluateJavascript("window.remote && window.remote('"+key+"')",null);
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e){
        String key;
        switch(e.getKeyCode()){
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A:
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:key="toggle";break;
            case KeyEvent.KEYCODE_MEDIA_PLAY:key="play";break;
            case KeyEvent.KEYCODE_MEDIA_PAUSE:key="pause";break;
            case KeyEvent.KEYCODE_DPAD_LEFT:key="left";break;
            case KeyEvent.KEYCODE_DPAD_RIGHT:key="right";break;
            case KeyEvent.KEYCODE_BACK:
                if(e.getAction()==KeyEvent.ACTION_UP)finish();
                return true;
            default:return super.dispatchKeyEvent(e);
        }
        if(e.getAction()==KeyEvent.ACTION_DOWN && e.getRepeatCount()==0)command(key);
        return true;
    }
    @Override protected void onPause(){
        command("pause");
        if(web!=null)web.onPause();
        super.onPause();
    }
    @Override protected void onResume(){
        super.onResume();
        if(web!=null){web.onResume();command("resume");}
    }
    @Override protected void onDestroy(){
        if(web!=null){
            if(web.getParent() instanceof ViewGroup)((ViewGroup)web.getParent()).removeView(web);
            web.destroy();web=null;
        }
        super.onDestroy();
    }
}
