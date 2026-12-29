package mandarin.auth;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

/** Local browser callback receiver. Does not launch a browser or exchange tokens. */
public final class PlanCallbackListener implements AutoCloseable {
    private final ServerSocket server;
    private final PlanAuthorization authorization;
    private final long deadline=System.nanoTime()+TimeUnit.MINUTES.toNanos(10);
    private boolean started;
    private volatile boolean closed;
    private Socket active;

    public PlanCallbackListener(String hostId,String clientId)throws IOException{
        server=new ServerSocket();
        try {
            server.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"),0),4);
            authorization=new PlanAuthorization(hostId,clientId,server.getLocalPort());
        } catch(IOException|RuntimeException e){server.close();throw e;}
    }
    public String authorizationUrl(){return authorization.authorizationUrl();}
    private int remaining(long end)throws SocketTimeoutException{
        long n=end-System.nanoTime();
        if(n<=0)throw new SocketTimeoutException("Callback expired");
        return (int)Math.max(1,Math.min(1000,TimeUnit.NANOSECONDS.toMillis(n)));
    }
    private String line(Socket socket,InputStream in,long end,int max)throws IOException{
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        while(bytes.size()<max){
            socket.setSoTimeout(remaining(end));
            int b;
            try{b=in.read();}catch(SocketTimeoutException e){remaining(end);continue;}
            if(b<0)throw new EOFException("Incomplete callback");
            if(b=='\n'){
                byte[] raw=bytes.toByteArray();
                if(raw.length==0||raw[raw.length-1]!='\r')throw new IOException("Invalid line ending");
                return new String(raw,0,raw.length-1,StandardCharsets.US_ASCII);
            }
            if(b>127||b<32&&b!='\r'&&b!='\t')throw new IOException("Invalid HTTP character");
            bytes.write(b);
        }
        throw new IOException("Callback too large");
    }
    private String readRequest(Socket socket)throws IOException{
        long end=Math.min(deadline,System.nanoTime()+TimeUnit.SECONDS.toNanos(3));
        InputStream input=new BufferedInputStream(socket.getInputStream());
        String[] parts=line(socket,input,end,8192).split(" ",-1);
        if(parts.length!=3||!"GET".equals(parts[0])||!"HTTP/1.1".equals(parts[2])||!parts[1].startsWith("/auth/callback?"))
            throw new IOException("Unexpected callback request");
        String host=null;int bytes=0;
        for(int i=0;i<64;i++){
            String h=line(socket,input,end,4096);bytes+=h.length();
            if(bytes>16384)throw new IOException("Headers too large");
            if(h.isEmpty()){
                if(!("127.0.0.1:"+server.getLocalPort()).equals(host))throw new IOException("Unexpected host");
                return "http://"+host+parts[1];
            }
            int colon=h.indexOf(':');
            if(colon<1)throw new IOException("Invalid header");
            if(h.substring(0,colon).equalsIgnoreCase("Host")){
                if(host!=null)throw new IOException("Duplicate host");
                host=h.substring(colon+1).trim();
            }
            if(h.substring(0,colon).equalsIgnoreCase("Transfer-Encoding")||h.substring(0,colon).equalsIgnoreCase("Content-Length"))
                throw new IOException("Unexpected request body");
        }
        throw new IOException("Too many headers");
    }
    private void reply(Socket socket,boolean ok){
        try{
            byte[] body=(ok?"Callback received. Return to Mandarin Lab and tap Finish sign-in.":"Authorization not completed. Return to Mandarin Lab.").getBytes(StandardCharsets.UTF_8);
            String headers="HTTP/1.1 "+(ok?"200 OK":"400 Bad Request")+"\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'none'\r\nConnection: close\r\nContent-Length: "+body.length+"\r\n\r\n";
            OutputStream out=socket.getOutputStream();out.write(headers.getBytes(StandardCharsets.US_ASCII));out.write(body);out.flush();
        }catch(IOException ignored){}
    }
    public PlanAuthorization.Exchange awaitCallback()throws IOException{
        synchronized(this){if(started||closed)throw new IllegalStateException("Listener unavailable");started=true;}
        try{
            while(!closed){
                server.setSoTimeout(remaining(deadline));
                Socket socket;
                try{socket=server.accept();}catch(SocketTimeoutException e){continue;}
                synchronized(this){if(closed){socket.close();throw new IOException("Cancelled");}active=socket;}
                try(Socket accepted=socket){
                    String callback;
                    try{callback=readRequest(accepted);}catch(IOException e){reply(accepted,false);continue;}
                    try{
                        PlanAuthorization.Exchange exchange=authorization.accept(callback);
                        reply(accepted,true);
                        return exchange;
                    }catch(IllegalArgumentException e){reply(accepted,false);}
                    catch(IllegalStateException e){reply(accepted,false);throw new IOException("Authorization ended");}
                }finally{synchronized(this){active=null;}}
            }
            throw new IOException("Cancelled");
        }finally{close();}
    }
    @Override public synchronized void close()throws IOException{
        closed=true;
        try{server.close();}finally{if(active!=null)active.close();}
    }
}
