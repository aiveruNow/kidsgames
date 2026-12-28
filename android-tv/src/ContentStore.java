package dk.kidsgames.tv.preview;

import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** A read-only view of the TV files on main. The active index changes only after verification. */
final class ContentStore {
    private static final String REPO = "aiveruNow/kidsgames";
    static final int FILE_LIMIT=16*1024*1024;
    static final long TOTAL_LIMIT=256L*1024*1024;
    private static final int INDEX_LIMIT=8000000;
    private final File root;
    private final Map<String,String> bundled;
    private final Catalog original;
    private volatile Snapshot active;

    private static final class Snapshot {
        final Map<String,String> files;
        final Catalog catalog;
        Snapshot(Map<String,String> files,Catalog catalog){
            this.files=Collections.unmodifiableMap(new HashMap<>(files));
            this.catalog=catalog;
        }
    }

    ContentStore(File root,InputStream manifest,byte[] catalog) throws Exception {
        this.root=root;
        Files.createDirectories(root.toPath());
        bundled=parse(new String(read(manifest,INDEX_LIMIT),UTF_8));
        original=new Catalog(catalog);
        original.validate(bundled.keySet());
        active=new Snapshot(bundled,original);
        File saved=new File(root,"active.json");
        if(saved.isFile()){
            try{
                Map<String,String> files=parse(new String(read(new FileInputStream(saved),INDEX_LIMIT),UTF_8));
                for(String path:files.keySet()){
                    String hash=files.get(path);
                    if(!hash.equals(bundled.get(path))&&!new File(root,hash).isFile())throw new IOException();
                }
                String id=files.get(Catalog.FILE);
                Catalog restored=bundled.get(Catalog.FILE).equals(id)?original:
                    new Catalog(read(new FileInputStream(new File(root,id)),Catalog.MAX_BYTES));
                restored.validate(files.keySet());
                active=new Snapshot(files,restored);
            } catch(Exception ignored){ /* Retain the bundled snapshot. */ }
        }
        prune();
    }
    private static Map<String,String> parse(String json) throws Exception {
        JSONObject obj = new JSONObject(json);
        Map<String,String> data = new HashMap<>();
        for (Iterator<String> it=obj.keys();it.hasNext();) {
            String name=it.next(), hash=obj.getString(name);
            if (!hash.matches("[a-f0-9]{40}")) throw new IOException();
            data.put(name,hash);
        }
        return data;
    }
    boolean updated(){return !active.files.equals(bundled);}
    String route(String id){return active.catalog.routes.get(id);}
    boolean channel(String id){return active.catalog.channels.contains(id);}
    synchronized void reset() throws IOException {
        Files.deleteIfExists(new File(root,"active.json").toPath());
        active=new Snapshot(bundled,original);
        prune();
    }
    interface Assets { InputStream open(String path) throws IOException; }
    InputStream open(String path,Assets apk) throws IOException {
        Snapshot snapshot=active;
        String hash=snapshot.files.get(path);
        if(hash==null)throw new FileNotFoundException(path);
        InputStream input=hash.equals(bundled.get(path))?apk.open(path):new FileInputStream(new File(root,hash));
        if(!snapshot.catalog.adapts(path))return input;
        String source=new String(read(input,FILE_LIMIT),UTF_8);
        return new ByteArrayInputStream(snapshot.catalog.adapt(path,source,snapshot.files.keySet()).getBytes(UTF_8));
    }
    static byte[] read(InputStream stream,int max) throws IOException {
        try(InputStream in=stream; ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[16384];
            for(int n;(n=in.read(buf))!=-1;){
                if(out.size()+n>max) throw new IOException("Size limit");
                out.write(buf,0,n);
            }
            return out.toByteArray();
        }
    }
    static byte[] get(String url,int max) throws IOException {
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setRequestProperty("User-Agent","Kidsgames-TV");
        c.setUseCaches(false);
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(12000);
        c.setReadTimeout(20000);
        try {
            if(c.getResponseCode()!=200) throw new IOException("HTTP "+c.getResponseCode());
            return read(c.getInputStream(),max);
        } finally { c.disconnect(); }
    }
    static final class Plan {
        final Map<String,String> index=new LinkedHashMap<>();
        final List<String> changed=new ArrayList<>();
        private Snapshot base;
        private Catalog catalog;
        private byte[] manifest;
        private String commit;
        long bytes;
        private String url(String path){return "https://raw.githubusercontent.com/"+REPO+"/"+commit+"/"+path;}
    }
    interface Fetch { byte[] load(String url,int max) throws IOException; }
    Plan check() throws Exception {
        return plan(get("https://api.github.com/repos/"+REPO+"/git/trees/main?recursive=1",INDEX_LIMIT),ContentStore::get);
    }
    Plan plan(byte[] response,Fetch fetch) throws Exception {
        JSONObject tree=new JSONObject(new String(response,UTF_8));
        Catalog.require(!tree.getBoolean("truncated"),"Incomplete tree");
        Plan result=new Plan();
        result.base=active;
        result.commit=tree.getString("sha");
        Catalog.require(result.commit.matches("[a-f0-9]{40}"),"Invalid commit");
        JSONArray files=tree.getJSONArray("tree");
        for(int i=0;i<files.length();i++){
            JSONObject f=files.getJSONObject(i);
            if(!Catalog.FILE.equals(f.getString("path")))continue;
            String hash=f.getString("sha");
            if(hash.equals(result.base.files.get(Catalog.FILE)))result.catalog=result.base.catalog;
            else if(hash.equals(bundled.get(Catalog.FILE)))result.catalog=original;
            else{
                result.manifest=fetch.load(result.url(Catalog.FILE),Catalog.MAX_BYTES);
                verify(result.manifest,hash);
                result.catalog=new Catalog(result.manifest);
            }
            break;
        }
        Catalog.require(result.catalog!=null,"Missing catalog");
        long total=0;
        for(int i=0;i<files.length();i++){
            JSONObject f=files.getJSONObject(i);
            String path=f.getString("path");
            if(!"blob".equals(f.getString("type"))||!result.catalog.includes(path))continue;
            String hash=f.getString("sha");
            long size=f.getLong("size");
            total+=size;
            Catalog.require(hash.matches("[a-f0-9]{40}")&&size>=0&&size<=FILE_LIMIT&&total<=TOTAL_LIMIT
                &&result.index.put(path,hash)==null,"Invalid file or size: "+path);
            if(!hash.equals(result.base.files.get(path))){
                result.changed.add(path);
                if(!hash.equals(bundled.get(path)))result.bytes+=size;
            }
        }
        result.catalog.validate(result.index.keySet());
        for(String path:result.base.files.keySet())if(!result.index.containsKey(path))result.changed.add(path);
        return result;
    }
    static String blob(byte[] data) throws Exception {
        MessageDigest md=MessageDigest.getInstance("SHA-1");
        md.update(("blob "+data.length+"\0").getBytes(UTF_8));
        StringBuilder id=new StringBuilder();
        for(byte b:md.digest(data))id.append(String.format(Locale.ROOT,"%02x",b & 255));
        return id.toString();
    }
    private static void verify(byte[] data,String hash) throws Exception {
        Catalog.require(blob(data).equals(hash),"Git blob mismatch");
    }
    void install(Plan p) throws Exception {install(p,ContentStore::get);}
    synchronized void install(Plan p,Fetch fetch) throws Exception {
        Catalog.require(active==p.base,"Stale update");
        Catalog.require(root.getUsableSpace()>p.bytes+4*1024*1024,"Not enough space");
        try{
            for(String name:p.changed){
                String hash=p.index.get(name);
                if(hash==null||hash.equals(bundled.get(name)))continue;
                byte[] data=name.equals(Catalog.FILE)?p.manifest:fetch.load(p.url(name),FILE_LIMIT);
                verify(data,hash);
                if(name.equals(Catalog.HOME))Catalog.require(new String(data,UTF_8).contains("id=\"update\""),"Missing update button");
                write(hash,data);
            }
            Snapshot next=new Snapshot(p.index,p.catalog);
            write("active.json",new JSONObject(next.files).toString().getBytes(UTF_8));
            active=next;
        } finally {prune();}
    }
    private void prune(){
        Set<String> keep=new HashSet<>(active.files.values());
        File[] files=root.listFiles();
        if(files!=null)for(File f:files)
            if((f.getName().matches("[a-f0-9]{40}")&&!keep.contains(f.getName()))||f.getName().endsWith(".tmp"))f.delete();
    }
    private void write(String name,byte[] bytes) throws IOException {
        Path tmp=new File(root,name+".tmp").toPath();
        Files.write(tmp,bytes);
        Files.move(tmp,new File(root,name).toPath(),StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
    }
}
