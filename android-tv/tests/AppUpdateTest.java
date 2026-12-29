package dk.kidsgames.tv.preview;

import java.io.*;
import java.security.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Checks which releases the app offers and that a damaged download is refused. */
public final class AppUpdateTest {
    private static final byte[] APK="apk".getBytes(UTF_8);
    private static byte[] release(String tag,String name,String digest,long size){
        return new JSONObject().put("tag_name",tag).put("assets",new JSONArray()
            .put(new JSONObject().put("name","notes.txt"))
            .put(new JSONObject().put("name",name).put("digest",digest).put("size",size))).toString().getBytes(UTF_8);
    }
    private static void check(boolean ok){if(!ok)throw new AssertionError();}
    private interface Step{void run() throws Exception;}
    private static void refused(Step step){
        try{step.run();}catch(Exception expected){return;}
        throw new AssertionError();
    }
    public static void main(String[] args) throws Exception {
        StringBuilder hex=new StringBuilder("sha256:");
        for(byte b:MessageDigest.getInstance("SHA-256").digest(APK))hex.append(String.format("%02x",b));
        String digest=hex.toString();
        byte[] good=release("tv-25","KuttiPlay.apk",digest,3);
        AppUpdate update=AppUpdate.parse(good,24);
        check(update.code==25&&update.url.equals("https://github.com/aiveruNow/kidsgames/releases/download/tv-25/KuttiPlay.apk"));
        check(AppUpdate.parse(good,25)==null&&AppUpdate.parse(good,26)==null);
        check(AppUpdate.parse(release("web-99","KuttiPlay.apk",digest,3),24)==null);
        refused(()->AppUpdate.parse(release("tv-25","Other.apk",digest,3),24));
        refused(()->AppUpdate.parse(release("tv-25","KuttiPlay.apk","md5:1",3),24));
        refused(()->AppUpdate.parse(release("tv-25","KuttiPlay.apk",digest,AppUpdate.LIMIT+1),24));
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        update.copy(new ByteArrayInputStream(APK),out);
        check(out.toString("UTF-8").equals("apk"));
        for(String bad:new String[]{"apx","ap","apkk"})
            refused(()->update.copy(new ByteArrayInputStream(bad.getBytes(UTF_8)),new ByteArrayOutputStream()));
        System.out.println("App release selection and download checks passed");
    }
}
