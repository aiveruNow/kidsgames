package dk.kidsgames.tv.preview;

import android.animation.ObjectAnimator;
import android.app.Activity;
import android.app.Dialog;
import android.content.DialogInterface;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.view.animation.LinearInterpolator;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Native confirmation stays separate from downloaded web content. */
final class UpdateDialog extends Dialog {
    private final LinearLayout panel, actions;
    private final TextView symbol, title, description;
    private Button primary;
    private boolean loading, vertical;
    private ObjectAnimator spin;
    private final float scale;
    private int px(float n) { return Math.round(n*scale); }

    UpdateDialog(Activity activity) {
        super(activity,android.R.style.Theme_Material_Dialog_NoActionBar);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        android.util.DisplayMetrics metrics=activity.getResources().getDisplayMetrics();
        scale=Math.min(metrics.widthPixels/960f,metrics.heightPixels/540f);
        panel=new LinearLayout(activity);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER_HORIZONTAL);
        panel.setPadding(px(26),px(22),px(26),px(24));
        GradientDrawable bg=new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xff144951,0xff122c40,0xff101f36});
        bg.setCornerRadius(px(24));
        bg.setStroke(Math.max(1,px(1)),0xff3a686f);
        panel.setBackground(bg);
        setContentView(panel);
        symbol=label(32,0xff78f4d8);
        symbol.setText("↻");
        symbol.setBackground(pill(0xff1d565b));
        symbol.setLayoutParams(new LinearLayout.LayoutParams(px(58),px(58)));
        title=label(24,Color.WHITE);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        title.setPadding(0,px(14),0,px(7));
        description=label(16,0xffd0e8ed);
        description.setLineSpacing(0,1.25f);
        actions=new LinearLayout(activity);
        actions.setGravity(Gravity.CENTER);
        actions.setPadding(0,px(20),0,0);
        panel.addView(actions);
        Window window=getWindow();
        window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        window.setDimAmount(.72f);
        window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
        window.setLayout(px(486),WindowManager.LayoutParams.WRAP_CONTENT);
    }
    private GradientDrawable pill(int color) {
        GradientDrawable bg=new GradientDrawable();
        bg.setColor(color);
        bg.setCornerRadius(px(32));
        return bg;
    }
    private TextView label(int size,int color){
        TextView t=new TextView(getContext());
        t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX,px(size));
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        t.setIncludeFontPadding(false);
        panel.addView(t);
        return t;
    }
    UpdateDialog heading(String text){ title.setText(text);return this; }
    UpdateDialog message(String text){description.setText(text);return this;}
    UpdateDialog vertical(){vertical=true;actions.setOrientation(LinearLayout.VERTICAL);symbol.setVisibility(View.GONE);return this;}
    UpdateDialog loading(){loading=true;setCancelable(false);actions.setVisibility(View.GONE);return this;}
    UpdateDialog icon(String s){symbol.setText(s);return this;}
    private void paint(Button b,boolean selected){
        b.setBackground(pill(selected?0xffffe163:0xff254956));
        b.setTextColor(selected?0xff112331:Color.WHITE);
        b.animate().scaleX(selected?1.06f:1f).scaleY(selected?1.06f:1f).setDuration(150).start();
    }
    private UpdateDialog add(String text, int which, DialogInterface.OnClickListener listener){
        Button b=new Button(getContext());
        b.setText(text);b.setAllCaps(false);b.setFocusable(true);
        b.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        b.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX,px(15));
        b.setPadding(0,0,0,0);
        b.setMinWidth(0);b.setMinHeight(0);
        paint(b,false);
        b.setOnFocusChangeListener((v,f)->paint(b,f));
        b.setOnClickListener(v->{dismiss();if(listener!=null)listener.onClick(this,which);});
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(px(vertical?390:120),px(vertical?38:42));
        lp.setMargins(px(7),px(vertical?3:4),px(7),px(vertical?3:4));
        actions.addView(b,which==BUTTON_NEUTRAL?0:-1,lp);
        if(which==BUTTON_POSITIVE || primary==null) primary=b;
        return this;
    }
    UpdateDialog positive(String text,DialogInterface.OnClickListener l){return add(text,BUTTON_POSITIVE,l);}
    UpdateDialog negative(String text,DialogInterface.OnClickListener l){return add(text,BUTTON_NEGATIVE,l);}
    UpdateDialog neutral(String text,DialogInterface.OnClickListener l){return add(text,BUTTON_NEUTRAL,l);}
    UpdateDialog open(){
        show();
        if(primary!=null)primary.requestFocus();
        panel.setAlpha(0f); panel.setTranslationY(px(10));
        panel.animate().alpha(1).translationY(0).setDuration(190).start();
        if(loading){
            spin=ObjectAnimator.ofFloat(symbol,View.ROTATION,0f,360f);
            spin.setInterpolator(new LinearInterpolator());spin.setDuration(1050);
            spin.setRepeatCount(ObjectAnimator.INFINITE);spin.start();
        }
        return this;
    }
    @Override protected void onStop(){if(spin!=null)spin.cancel();super.onStop();}
}
