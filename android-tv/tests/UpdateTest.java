package dk.kidsgames.tv.preview;

import java.io.*;
import java.nio.file.*;
import java.util.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Exercise the production updater against an in-memory Git tree. Never writes to GitHub. */
public final class UpdateTest {
    private static Path assets;
    private static File cache;
    private static final String ENTRY="games/test-game/index.html";
    private static final Map<String,byte[]> remote=new LinkedHashMap<>();
    private static final String REV="0123456789012345678901234567890123456789";
    private static ContentStore restart() throws Exception {
        return new ContentStore(cache,Files.newInputStream(assets.resolve("bundled.json")),Files.readAllBytes(assets.resolve(Catalog.FILE)));
    }
    private static byte[] tree() throws Exception {
        JSONObject index=new JSONObject(new String(Files.readAllBytes(assets.resolve("bundled.json")),UTF_8));
        JSONArray files=new JSONArray();
        for(String path:index.keySet()){
            if(!remote.containsKey(path))files.put(file(path,index.getString(path),Files.size(assets.resolve(path))));
        }
        for(String path:remote.keySet()){
            byte[] data=remote.get(path);
            files.put(file(path,ContentStore.blob(data),data.length));
        }
        return new JSONObject().put("sha",REV).put("truncated",false).put("tree",files).toString().getBytes(UTF_8);
    }
    private static JSONObject file(String name,String hash,long size){
        return new JSONObject().put("type","blob").put("path",name).put("sha",hash).put("size",size);
    }
    private static byte[] fetch(String url,int limit){
        String[] parts=url.split("/"+REV+"/");
        if(parts.length!=2||!remote.containsKey(parts[1]))throw new AssertionError(url);
        return remote.get(parts[1]);
    }
    private static void check(boolean ok){if(!ok)throw new AssertionError();}
    public static void main(String[] args) throws Exception {
        assets=Paths.get(args[0]);
        cache=Files.createTempDirectory(assets.getParent(),"test-cache").toFile();
        ContentStore store=restart();
        check(store.plan(tree(),UpdateTest::fetch).changed.isEmpty());
        JSONObject catalog=new JSONObject(new String(Files.readAllBytes(assets.resolve(Catalog.FILE)),UTF_8));
        catalog.getJSONArray("games").put(new JSONObject().put("id","test-game").put("section","Test").put("title","Test"));
        remote.put(Catalog.FILE,catalog.toString().getBytes(UTF_8));
        try{store.plan(tree(),UpdateTest::fetch);throw new AssertionError();}catch(IOException expected){}
        remote.put(ENTRY,"<body>OK</body>".getBytes(UTF_8));
        remote.put("games/unpublished/index.html",new byte[0]);
        ContentStore.Plan update=store.plan(tree(),UpdateTest::fetch);
        check(update.changed.size()==2);
        try{store.install(update,(url,max)->{throw new IOException("offline");});throw new AssertionError();}catch(IOException expected){}
        check(!restart().updated());
        store.install(update,UpdateTest::fetch);
        store=restart();
        check(store.route("test-game").equals(ENTRY+"?tv=1"));
        check(Arrays.equals(ContentStore.read(store.open(ENTRY,name->{throw new AssertionError();}),100),remote.get(ENTRY)));
        remote.put(ENTRY,"new".getBytes(UTF_8));
        try{store.install(store.plan(tree(),UpdateTest::fetch),(url,max)->new byte[0]);throw new AssertionError();}catch(IOException expected){}
        check(restart().route("test-game")!=null);
        remote.clear();
        store.install(store.plan(tree(),UpdateTest::fetch),UpdateTest::fetch);
        check(restart().route("test-game")==null);
        store.reset();
        check(!store.updated());
        System.out.println("Catalog, missing entry, interruption, install, restart, corrupt asset, removal and reset passed");
    }
}
