package dk.kidsgames.tv.preview;

import java.io.*;
import java.net.*;
import java.security.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Finds and downloads new app versions from GitHub releases. Android itself checks the signature. */
final class AppUpdate {
    private static final String REPO="aiveruNow/kidsgames", APK="KuttiPlay.apk";
    static final long LIMIT=200L*1024*1024;
    final int code;
    final long bytes;
    final String url;
    private final String sha256;
    private AppUpdate(int code,long bytes,String sha256){
        this.code=code;this.bytes=bytes;this.sha256=sha256;
        url="https://github.com/"+REPO+"/releases/download/tv-"+code+"/"+APK;
    }
    /** Returns null when there is nothing newer than the installed version code. */
    static AppUpdate check(int installed) throws Exception {
        return parse(ContentStore.get("https://api.github.com/repos/"+REPO+"/releases/latest",1000000),installed);
    }
    static AppUpdate parse(byte[] json,int installed) throws Exception {
        JSONObject release=new JSONObject(new String(json,UTF_8));
        String tag=release.getString("tag_name");
        if(!tag.matches("tv-[1-9][0-9]{0,8}"))return null;
        int code=Integer.parseInt(tag.substring(3));
        if(code<=installed)return null;
        JSONArray assets=release.getJSONArray("assets");
        for(int i=0;i<assets.length();i++){
            JSONObject file=assets.getJSONObject(i);
            if(!APK.equals(file.getString("name")))continue;
            String digest=file.getString("digest");
            long size=file.getLong("size");
            if(!digest.matches("sha256:[a-f0-9]{64}")||size<=0||size>LIMIT)throw new IOException("Bad release");
            return new AppUpdate(code,size,digest.substring(7));
        }
        throw new IOException("Missing APK");
    }
    void download(OutputStream out) throws Exception {
        HttpURLConnection c=open(url);
        try{
            if(c.getResponseCode()==302){
                URL next=new URL(c.getHeaderField("Location"));
                if(!next.getProtocol().equals("https")||!next.getHost().endsWith(".githubusercontent.com"))throw new IOException("Bad redirect");
                c.disconnect();
                c=open(next.toString());
            }
            if(c.getResponseCode()!=200)throw new IOException("HTTP "+c.getResponseCode());
            copy(c.getInputStream(),out);
        }finally{c.disconnect();}
    }
    void copy(InputStream stream,OutputStream out) throws Exception {
        MessageDigest hash=MessageDigest.getInstance("SHA-256");
        long total=0;
        try(InputStream in=stream){
            byte[] buf=new byte[65536];
            for(int n;(n=in.read(buf))!=-1;){
                if((total+=n)>bytes)throw new IOException("Size mismatch");
                hash.update(buf,0,n);
                out.write(buf,0,n);
            }
        }
        StringBuilder hex=new StringBuilder();
        for(byte b:hash.digest())hex.append(String.format("%02x",b));
        if(total!=bytes||!hex.toString().equals(sha256))throw new IOException("Checksum mismatch");
    }
    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setRequestProperty("User-Agent","Kidsgames-TV");
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(12000);
        c.setReadTimeout(30000);
        return c;
    }
}
