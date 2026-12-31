package dk.kidsgames.tv.preview;

import java.io.*;
import java.nio.file.*;
import org.json.*;

public class GameStoreTest {
    interface Action { void run() throws Exception; }
    static void reject(Action action)throws Exception{
        try{action.run();}catch(IOException expected){return;}
        throw new AssertionError("Package should have failed");
    }
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    public static void main(String[] args)throws Exception{
        File root=new File(args[0]);
        byte[] first=Files.readAllBytes(Paths.get(args[1])),second=Files.readAllBytes(Paths.get(args[2]));
        String id="skriv-svaret";
        JSONArray base=new JSONArray();
        GameStore store=new GameStore(root,base);
        reject(()->new GameStore(root,new JSONArray().put(new JSONObject().put("id",id))).install(new ByteArrayInputStream(first)));
        store.install(new ByteArrayInputStream(first));
        check(store.route(id).endsWith("1.0.0"));
        JSONArray rows=new JSONArray();
        store.append(rows);
        check(rows.getJSONObject(0).getString("section").equals("Matematik"));
        try(InputStream cover=store.open("games/"+id+"/cover.svg")){check(cover.read()!=-1);}
        reject(()->store.open("games/"+id+"/../current"));
        byte[] broken=second.clone();
        broken[500]^=1;
        reject(()->store.install(new ByteArrayInputStream(broken)));
        reject(()->store.install(new ByteArrayInputStream(second,0,50)));
        reject(()->store.install(new ByteArrayInputStream(first)));
        check(store.route(id).endsWith("1.0.0"));
        store.install(new ByteArrayInputStream(second));
        reject(()->store.install(new ByteArrayInputStream(first)));
        GameStore restored=new GameStore(root,base);
        check(restored.route(id).endsWith("1.1.0")&&restored.hasPrevious(id));
        restored.rollback(id);
        check(new GameStore(root,base).route(id).endsWith("1.0.0"));
        restored.rollback(id);
        check(new GameStore(root,base).route(id)==null);
        System.out.println("Install, catalogue, cover, traversal, reserved ID, corruption, interruption, replay, upgrade, restart, rollback and removal passed");
    }
}
