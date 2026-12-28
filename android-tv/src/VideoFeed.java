package dk.kidsgames.tv.preview;

import java.io.*;
import java.util.*;
import javax.xml.parsers.SAXParserFactory;
import org.xml.sax.Attributes;
import org.xml.sax.helpers.DefaultHandler;
import org.json.*;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Only feed entries belonging to the configured channel may launch a player. */
final class VideoFeed {
    private final Map<String,Set<String>> allowed=new HashMap<>();

    static Map<String,String> parse(byte[] bytes,String channel) throws Exception {
        String xml=new String(bytes,UTF_8);
        if(xml.contains("<!DOCTYPE")||xml.contains("<!ENTITY"))throw new IOException("Unexpected DTD");
        Map<String,String> result=new LinkedHashMap<>();
        SAXParserFactory factory=SAXParserFactory.newInstance();
        factory.setNamespaceAware(true);
        factory.newSAXParser().parse(new org.xml.sax.InputSource(new StringReader(xml)),new DefaultHandler(){
            final String atom="http://www.w3.org/2005/Atom", yt="http://www.youtube.com/xml/schemas/2015";
            String id,title,owner;
            int depth=0;
            final StringBuilder text=new StringBuilder();
            @Override public void startElement(String uri,String local,String q,Attributes attrs){
                if(depth==0 && atom.equals(uri)&&local.equals("entry")){
                    depth=1; id=owner=title="";
                }else if(depth>0)depth++;
                text.setLength(0);
            }
            @Override public void characters(char[] chars,int start,int length){text.append(chars,start,length);}
            @Override public void endElement(String uri,String local,String q){
                if(depth==0)return;
                if(depth==2){
                    String value=text.toString().trim();
                    if(yt.equals(uri)&&local.equals("videoId"))id=value;
                    if(yt.equals(uri)&&local.equals("channelId"))owner=value;
                    if(atom.equals(uri)&&local.equals("title"))title=value;
                }
                if(--depth==0 && channel.equals(owner) && id.matches("[a-zA-Z0-9_-]{11}") &&
                    !title.isEmpty() && result.size()<15)result.put(id,title);
            }
        });
        if(result.isEmpty())throw new IOException("Empty feed");
        return result;
    }

    byte[] load(String channel) throws Exception {
        byte[] xml=ContentStore.get("https://www.youtube.com/feeds/videos.xml?channel_id="+channel,1024*1024);
        Map<String,String> items=parse(xml,channel);
        JSONArray array=new JSONArray();
        for(Map.Entry<String,String> e:items.entrySet())
            array.put(new JSONObject().put("id",e.getKey()).put("title",e.getValue()));
        synchronized(this){allowed.put(channel,new HashSet<>(items.keySet()));}
        return array.toString().getBytes(UTF_8);
    }

    synchronized boolean contains(String channel,String video){
        Set<String> ids=allowed.get(channel);
        return ids!=null&&ids.contains(video);
    }
}
