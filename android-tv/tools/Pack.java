package dk.kidsgames.tv.preview;

import java.nio.file.*;
import java.util.*;
import java.util.stream.Stream;
import org.json.JSONObject;

/** Host-side build using the exact same catalog rules as the Android updater. */
public final class Pack {
    public static void main(String[] args) throws Exception {
        Path output=Paths.get(args[0]);
        Catalog catalog=new Catalog(Files.readAllBytes(Paths.get(Catalog.FILE)));
        Map<String,String> index=new TreeMap<>();
        long size=0;
        for(String dir:Arrays.asList("games","shared","tv")){
            try(Stream<Path> stream=Files.walk(Paths.get(dir))){
                for(Iterator<Path> it=stream.iterator();it.hasNext();){
                    Path p=it.next();
                    String name=p.toString();
                    if(!catalog.includes(name)||!Files.isRegularFile(p,LinkOption.NOFOLLOW_LINKS))continue;
                    size+=Files.size(p);
                    Catalog.require(size<=ContentStore.TOTAL_LIMIT&&Files.size(p)<=ContentStore.FILE_LIMIT,"Oversized "+name);
                    Path dest=output.resolve(p);
                    Files.createDirectories(dest.getParent());
                    Files.copy(p,dest);
                    index.put(name,ContentStore.blob(Files.readAllBytes(dest)));
                }
            }
        }
        catalog.validate(index.keySet());
        Files.write(output.resolve("bundled.json"),new JSONObject(index).toString().getBytes("UTF-8"));
        System.out.println(catalog.routes.size()+" games, "+index.size()+" assets");
    }
}
