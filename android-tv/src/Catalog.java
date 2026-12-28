package dk.kidsgames.tv.preview;

import java.io.IOException;
import java.util.*;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Versioned contract used both by the offline packer and by the Android updater. */
final class Catalog {
    static final String FILE="tv/catalog.json", HOME="tv/home/index.html";
    static final int MAX_BYTES=512*1024;
    private static final String ID="[a-z0-9][a-z0-9-]{0,79}";
    final Set<String> channels=new HashSet<>();
    final Map<String,String> routes=new LinkedHashMap<>();
    private final Map<String,String> adapters=new HashMap<>();
    private final Set<String> required=new HashSet<>(Arrays.asList(FILE,HOME,"tv/home/menu.js",
        "tv/home/art.js","tv/home/style.css"));
    private final List<String> dirs=new ArrayList<>(Arrays.asList("tv/home/","tv/adapters/"));

    static void require(boolean valid,String message) throws IOException {
        if(!valid) throw new IOException(message);
    }

    Catalog(byte[] data) throws Exception {
        require(data.length<=MAX_BYTES,"Catalog too large");
        JSONObject json=new JSONObject(new String(data,UTF_8));
        require(json.getInt("schema")==1,"Unsupported TV catalog");
        JSONArray videos=json.optJSONArray("videos");
        if(videos!=null && videos.length()>0)required.add("tv/home/videos.js");
        if(videos!=null)for(int i=0;i<videos.length();i++){
            JSONObject row=videos.getJSONObject(i);
            String channel=row.getString("channel");
            require(channel.matches("UC[A-Za-z0-9_-]{22}")&&channels.add(channel)&&!row.getString("section").trim().isEmpty(),"Invalid channel");
        }
        JSONArray shared=json.getJSONArray("shared");
        for(int i=0;i<shared.length();i++){
            String name=shared.getString(i);
            require(name.matches("[a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*(/|[.][a-z0-9]+)"),"Invalid shared asset");
            if(name.endsWith("/")) dirs.add("shared/"+name);
            else required.add("shared/"+name);
        }
        String featured=json.getString("featured");
        JSONArray games=json.getJSONArray("games");
        for(int i=0;i<games.length();i++){
            JSONObject game=games.getJSONObject(i);
            String id=game.getString("id"), query=game.optString("query","");
            require(id.matches(ID) && !routes.containsKey(id),"Invalid or duplicate game: "+id);
            require(!game.getString("title").trim().isEmpty(),"Missing title");
            if(!id.equals(featured)) require(!game.getString("section").trim().isEmpty(),"Missing section");
            require(query.matches("([a-zA-Z0-9_-]+=[a-zA-Z0-9_-]+(&[a-zA-Z0-9_-]+=[a-zA-Z0-9_-]+)*)?"),"Invalid query");
            String dir="games/"+id+"/", entry=dir+"index.html";
            dirs.add(dir);
            required.add(entry);
            routes.put(id,entry+"?tv=1"+(query.isEmpty()?"":"&"+query));
            if(game.has("adapter")){
                String adapter=game.getString("adapter");
                require(adapter.matches(ID),"Invalid adapter");
                String prefix="tv/adapters/"+adapter;
                required.add(prefix+".js");
                adapters.put(entry,prefix);
            }
            if(game.has("cover")){
                String cover=game.getString("cover");
                require(cover.matches("[a-zA-Z0-9_-]+[.](webp|svg|png|jpg|jpeg)"),"Invalid cover");
                required.add(dir+cover);
            }
        }
        require(routes.containsKey(featured),"Unknown featured game");
        JSONArray previews=json.getJSONArray("previews");
        for(int i=0;i<previews.length();i++){
            JSONObject group=previews.getJSONObject(i);
            group.getString("section");
            JSONArray titles=group.getJSONArray("titles");
            for(int j=0;j<titles.length();j++) titles.getString(j);
        }
    }

    static boolean safe(String name){
        return name.matches("[a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*[.](css|html|js|mp3|png|webp|svg|json|jpg|jpeg|woff2|ogg|wav)");
    }
    boolean includes(String path){
        if(!safe(path))return false;
        if(required.contains(path))return true;
        for(String dir:dirs)if(path.startsWith(dir))return true;
        return false;
    }
    void validate(Set<String> files) throws IOException {
        for(String name:required)require(files.contains(name),"Missing "+name);
        for(String dir:dirs)if(dir.startsWith("shared/"))
            require(files.stream().anyMatch(f->f.startsWith(dir)),"Missing "+dir);
    }
    boolean adapts(String path){return adapters.containsKey(path)||path.equals("shared/topbar.js");}
    String adapt(String name,String source,Set<String> files){
        if(name.equals("shared/topbar.js"))
            return source.replace("if (requestFs && !alreadyFullscreen)","if (false)")
                .replace("const arrow = /^Arrow","if (e.target.tagName === 'SELECT' && !/^Arrow/.test(e.key)) return;\n    const arrow = /^Arrow");
        String prefix=adapters.get(name);
        if(prefix==null)return source;
        if(files.contains(prefix+".css"))
            source=source.replace("</head>","<link rel='stylesheet' href='/"+prefix+".css'></head>");
        return source.replace("</body>","<script src='/"+prefix+".js'></script></body>");
    }
}
