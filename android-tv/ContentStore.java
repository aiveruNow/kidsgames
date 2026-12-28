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
    private static final int LIMIT = 32 * 1024 * 1024;
    private final File root;
    private final Map<String,String> bundled;
    private volatile Map<String,String> active;

    ContentStore(File root, InputStream manifest) throws Exception {
        this.root = root;
        Files.createDirectories(root.toPath());
        bundled = parse(new String(read(manifest, LIMIT), UTF_8));
        active = bundled;
        File saved = new File(root,"active.json");
        if (saved.isFile()) {
            try {
                Map<String,String> data = parse(new String(Files.readAllBytes(saved.toPath()), UTF_8));
                for (String key : data.keySet())
                    if (!data.get(key).equals(bundled.get(key)) && !new File(root,data.get(key)).isFile()) return;
                active = data;
            } catch (Exception ignored) { /* Fall back to the original APK. */ }
        }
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
    boolean updated() { return !active.equals(bundled); }
    void reset() throws IOException {
        Files.deleteIfExists(new File(root,"active.json").toPath());
        active = bundled;
    }
    InputStream override(String name) throws IOException {
        String hash=active.get(name);
        if(hash==null || hash.equals(bundled.get(name))) return null;
        FileInputStream in=new FileInputStream(new File(root,hash));
        if(!name.equals("games/hej-banan/index.html") && !name.equals("shared/topbar.js")) return in;
        // Match the TV-only adaptations made to the embedded assets by build.sh.
        String s=new String(read(in,LIMIT),UTF_8);
        if(name.endsWith(".html")) {
            s=s.replace("</head>","<link rel=\"stylesheet\" href=\"tv.css\"></head>")
                .replace("</body>","<script src=\"tv.js\"></script></body>");
        } else {
            s=s.replace("if (requestFs && !alreadyFullscreen)","if (false)")
                .replace("const arrow = /^Arrow","if (e.target.tagName === 'SELECT' && !/^Arrow/.test(e.key)) return;\n    const arrow = /^Arrow");
        }
        return new ByteArrayInputStream(s.getBytes(UTF_8));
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
    private static byte[] get(String url,int max) throws IOException {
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
        final Map<String,String> index=new HashMap<>(), paths=new HashMap<>();
        final List<String> changed=new ArrayList<>();
        String commit;
        int bytes;
    }
    Plan check() throws Exception {
        return plan(get("https://api.github.com/repos/"+REPO+"/git/trees/main?recursive=1",6000000));
    }
    Plan plan(byte[] response) throws Exception {
        JSONObject tree=new JSONObject(new String(response,UTF_8));
        if(tree.getBoolean("truncated")) throw new IOException("Incomplete tree");
        Plan result=new Plan();
        result.commit=tree.getString("sha");
        if(!result.commit.matches("[a-f0-9]{40}")) throw new IOException();
        JSONArray files=tree.getJSONArray("tree");
        long total=0;
        for(int i=0;i<files.length();i++){
            JSONObject file=files.getJSONObject(i);
            String path=file.getString("path");
            if(!"blob".equals(file.getString("type")) || !path.matches("[A-Za-z0-9_./-]+") || path.contains("..")) continue;
            String name;
            if(path.equals("android-tv/catalog.html")) name="catalog.html";
            else if(path.matches("android-tv/tv[.](css|js)")) name="games/hej-banan/"+path.substring(11);
            else if(path.equals("android-tv/riyana.js")) name="riyana.js";
            else if(path.matches("(shared/princess/|games/prinsesse-(find-tallet|hvor-mange|laer-tallene|smykkeskrinet)/|games/hej-banan/|shared/tamil-words/).+[.](css|html|js|mp3|png|webp|svg)") ||
                    path.equals("shared/topbar.js") || path.equals("shared/synth.js")) name=path;
            else continue;
            String sha=file.getString("sha");
            int size=file.getInt("size");
            total+=size;
            if(!sha.matches("[a-f0-9]{40}") || size<0 || total>LIMIT || result.index.put(name,sha)!=null) throw new IOException();
            result.paths.put(name,path);
            if(!sha.equals(active.get(name))){
                result.changed.add(name);
                if(!sha.equals(bundled.get(name))) result.bytes+=size;
            }
        }
        if(!result.index.keySet().containsAll(bundled.keySet())) throw new IOException("Missing TV files");
        return result;
    }
    interface Fetch { byte[] load(String url,int max) throws IOException; }
    void install(Plan p) throws Exception { install(p,ContentStore::get); }
    void install(Plan p,Fetch fetch) throws Exception {
        for(String name:p.changed){
            String hash=p.index.get(name);
            if(hash.equals(bundled.get(name))) continue;
            byte[] data=fetch.load("https://raw.githubusercontent.com/"+REPO+"/"+p.commit+"/"+p.paths.get(name),LIMIT);
            if(name.equals("catalog.html") && !new String(data,UTF_8).contains("id=\"update\""))
                throw new IOException("Catalog needs update control");
            MessageDigest md=MessageDigest.getInstance("SHA-1");
            md.update(("blob "+data.length+"\0").getBytes(UTF_8));
            StringBuilder id=new StringBuilder();
            for(byte b:md.digest(data)) id.append(String.format(Locale.ROOT,"%02x",b & 255));
            if(!hash.equals(id.toString())) throw new IOException("Git blob mismatch");
            write(hash,data);
        }
        write("active.json",new JSONObject(p.index).toString().getBytes(UTF_8));
        active=p.index;
        Set<String> keep=new HashSet<>(active.values());
        File[] files=root.listFiles();
        if(files!=null) for(File f:files)
            if(f.getName().matches("[a-f0-9]{40}") && !keep.contains(f.getName())) f.delete();
    }
    private void write(String name,byte[] bytes) throws IOException {
        Path tmp=new File(root,name+".tmp").toPath();
        Files.write(tmp,bytes);
        Files.move(tmp,new File(root,name).toPath(),StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
    }
}
