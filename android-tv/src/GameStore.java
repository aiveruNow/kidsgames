package dk.kidsgames.tv.preview;

import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.util.*;
import java.util.zip.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Trusted first-party games only. The active pointer is the sole commit point. */
final class GameStore {
    private static final String PUBLIC_KEY="MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAstwwtI+FmfX0kRWYNVgWEyjYCtR4J05P1HZhIUW+AKHR/YnKGThTlu+a70w8E5GJ0bG4sue9PqKiSbgMIXknyvlC45AlLmJOflIIDG+N5j9Oz2EOPI7eydjSEiHoa8paZ7Z1dTsU2btgkAvLTzqYeSY8/vhBynHuFhUfSZ/RkoAskAh8e75xiOTN4I2K1BACrzKo8NAVe/JTdRbObA/qrEUoBYPiJFT08jDSPaiYzPscou5eFByRazhe5na6y/s6kSM7ZpSTSaR1ODMLSr3xv97svDtqKJHMdbD82562ah29pMIk82A0KdFEJXOzpOgu7Pl9e32uvnOQGWTeVgm89sVxORjA5McplZBdStfSKB/kjcogJngesvc+L3dJOT/iyHPV1xMS/YHmNOdTwAWnT+ETkt8EojZxsm+c/xLrCipXKnrLZgZHvGbD5iblHikc1/jJq/2Jz3/STmUVOdaD2VyyVo7gQleN3+DUqMslcN+gwSzdLh+hVi2VxEvPmqGhAgMBAAE=";
    private static final String ID="[a-z0-9][a-z0-9-]{0,79}";
    private static final String VERSION="[0-9]{1,8}([.][0-9]{1,8}){2}";
    private static final int MB=1024*1024;
    private final Path root;
    private final Map<String,JSONObject> active=new TreeMap<>();
    private final Set<String> reserved=new HashSet<>();
    private final String key;

    GameStore(File folder, JSONArray bundled) { this(folder,bundled,PUBLIC_KEY); }
    GameStore(File folder, JSONArray bundled, String publicKey) {
        root=folder.toPath();
        key=publicKey;
        reserved.add("regneliv");
        for(int i=0;i<bundled.length();i++)reserved.add(bundled.optJSONObject(i).optString("id"));
        File[] dirs=folder.listFiles();
        if(dirs!=null)for(File dir:dirs)try{
            String id=dir.getName();
            if(id.matches(ID)&&!reserved.contains(id)){
                String[] state=state(id);
                if(state.length>0)active.put(id,metadata(id,state[0]));
            }
        }catch(Exception ignored){ /* isolate broken entries */ }
    }
    private static void require(boolean valid)throws IOException{
        if(!valid)throw new IOException("Invalid game package");
    }
    private String[] state(String id)throws IOException{
        Path file=root.resolve(id).resolve("current");
        if(!Files.exists(file))return new String[0];
        String[] parts=new String(Files.readAllBytes(file),UTF_8).split(",");
        for(String v:parts)require(v.matches(VERSION));
        return parts;
    }
    private JSONObject metadata(String id,String version)throws Exception{
        Path dir=root.resolve(id).resolve(version);
        JSONObject m=new JSONObject(new String(Files.readAllBytes(dir.resolve("manifest.json")),UTF_8));
        require(id.equals(m.getString("id"))&&version.equals(m.getString("version")));
        require(Files.isRegularFile(dir.resolve("index.html"))&&Files.isRegularFile(dir.resolve("cover.svg")));
        return m;
    }
    synchronized String route(String id){
        return active.containsKey(id)?"games/"+id+"/index.html?tv=1&v="+active.get(id).optString("version"):null;
    }
    synchronized InputStream open(String name)throws IOException{
        String[] path=name.split("/",3);
        if(path.length!=3||!"games".equals(path[0])||!active.containsKey(path[1]))return null;
        require(validName(path[2]));
        return new FileInputStream(root.resolve(path[1]).resolve(active.get(path[1]).optString("version")).resolve(path[2]).toFile());
    }
    synchronized void append(JSONArray games)throws JSONException{
        for(JSONObject meta:active.values()){
            JSONObject row=new JSONObject();
            for(String field:new String[]{"id","title","section","version"})row.put(field,meta.getString(field));
            games.put(row.put("cover","cover.svg"));
        }
    }
    synchronized String[] ids(){return active.keySet().toArray(new String[0]);}
    synchronized String label(String id){
        JSONObject m=active.get(id);
        return m.optString("title")+"  ·  "+m.optString("version");
    }
    private static boolean validName(String name){
        return name.length()<=240&&name.matches("[a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*[.](html|css|js|json|svg|webp|png|jpg|wav|mp3|ogg|woff2)");
    }
    private static void remove(File file)throws IOException{
        File[] children=file.listFiles();
        if(children!=null)for(File child:children)remove(child);
        Files.deleteIfExists(file.toPath());
    }
    private static boolean newer(String next,String old){
        String[] a=next.split("[.]"),b=old.split("[.]");
        for(int i=0;i<3;i++){
            int diff=Integer.parseInt(a[i])-Integer.parseInt(b[i]);
            if(diff!=0)return diff>0;
        }
        return false;
    }
    private void commit(String id,String version,String previous)throws Exception{
        JSONObject meta=metadata(id,version);
        Path dir=root.resolve(id),tmp=dir.resolve("next");
        Files.write(tmp,(version+(previous==null?"":","+previous)).getBytes(UTF_8));
        Files.move(tmp,dir.resolve("current"),StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
        active.put(id,meta);
    }
    synchronized void rollback(String id)throws Exception{
        require(active.containsKey(id));
        String[] versions=state(id);
        if(versions.length==2)commit(id,versions[1],null);
        else{
            Files.delete(root.resolve(id).resolve("current"));
            active.remove(id);
        }
        try{remove(root.resolve(id).resolve(versions[0]).toFile());}catch(IOException ignored){}
    }
    synchronized boolean hasPrevious(String id)throws IOException{
        return active.containsKey(id)&&state(id).length==2;
    }
    private static void unpack(Path archive,Path stage)throws IOException{
        Set<String> seen=new HashSet<>();
        int total=0;
        byte[] buffer=new byte[16384];
        try(ZipFile zip=new ZipFile(archive.toFile())){
            Enumeration<? extends ZipEntry> entries=zip.entries();
            while(entries.hasMoreElements()){
                ZipEntry entry=entries.nextElement();
                String name=entry.getName();
                require(validName(name)&&seen.add(name)&&seen.size()<=2048);
                Path dest=stage.resolve(name);
                Files.createDirectories(dest.getParent());
                int size=0;
                try(InputStream in=zip.getInputStream(entry);OutputStream out=Files.newOutputStream(dest,StandardOpenOption.CREATE_NEW)){
                    for(int n;(n=in.read(buffer))!=-1;){
                        size+=n;
                        total+=n;
                        require(size<=16*MB&&total<=64*MB);
                        out.write(buffer,0,n);
                    }
                }
            }
        }
        require(seen.contains("cover.svg")&&Files.size(stage.resolve("manifest.json"))<=65536);
        require(new String(Files.readAllBytes(stage.resolve("index.html")),UTF_8).contains("../../shared/kuttiplay.js"));
    }
    private void verify(InputStream source,Path archive)throws Exception{
        DataInputStream input=new DataInputStream(source);
        require(input.readInt()==0x4b504731);
        byte[] signature=new byte[384],buffer=new byte[16384];
        input.readFully(signature);
        Signature verifier=Signature.getInstance("SHA256withRSA");
        verifier.initVerify(KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(Base64.getDecoder().decode(key))));
        int size=0;
        try(OutputStream out=Files.newOutputStream(archive)){
            for(int n;(n=input.read(buffer))!=-1;){
                size+=n;
                require(size<=32*MB);
                verifier.update(buffer,0,n);
                out.write(buffer,0,n);
            }
        }
        require(verifier.verify(signature));
    }
    String install(InputStream source)throws Exception{
        Files.createDirectories(root);
        Path work=Files.createTempDirectory(root,".incoming");
        try{
            Path archive=work.resolve("payload"),stage=work.resolve("game");
            verify(source,archive);
            unpack(archive,stage);
            JSONObject meta=new JSONObject(new String(Files.readAllBytes(stage.resolve("manifest.json")),UTF_8));
            String id=meta.getString("id"),version=meta.getString("version");
            require(id.matches(ID)&&!reserved.contains(id)&&version.matches(VERSION));
            require(meta.getInt("sdk")==1&&meta.getInt("schema")==1&&"index.html".equals(meta.getString("entry")));
            for(String field:new String[]{"title","section"}){
                String value=meta.getString(field).trim();
                require(!value.isEmpty()&&value.length()<=80);
            }
            Set<String> services=new HashSet<>();
            JSONArray list=meta.getJSONArray("services");
            for(int i=0;i<list.length();i++){
                String s=list.getString(i);
                require(s.matches("connect|controller|audio|speech|handwriting|math|multiplayer|storage")&&services.add(s));
            }
            String layout=meta.getString("layout");
            require(layout.matches("ink|speech|numbers")&&services.contains("connect")&&services.contains("controller")
                &&services.contains(layout.equals("ink")?"handwriting":layout.equals("speech")?"speech":"controller"));
            synchronized(this){
                String[] old=state(id);
                require(old.length==0||newer(version,old[0]));
                Path dir=Files.createDirectories(root.resolve(id)),target=dir.resolve(version);
                if(Files.exists(target))remove(target.toFile());
                Files.move(stage,target,StandardCopyOption.ATOMIC_MOVE);
                commit(id,version,old.length==0?null:old[0]);
                if(old.length==2)try{remove(dir.resolve(old[1]).toFile());}catch(IOException ignored){}
                return label(id);
            }
        }finally{try{remove(work.toFile());}catch(IOException ignored){}}
    }
}
