package mandarin.auth;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import java.io.*;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Native-only authenticated encryption in app-private no-backup storage. */
final class PlanCredentialVault {
    private static final String ALIAS="mandarin.plan.session.v1";
    private static final int MAX=262144;
    private static final byte[] AAD={77,76,1};
    private final AtomicFile file;
    PlanCredentialVault(Context context){
        file=new AtomicFile(new File(context.getNoBackupFilesDir(),"mandarin-plan-session.v1"));
    }
    private KeyStore store() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);return ks;
    }
    private SecretKey key(boolean create)throws Exception{
        KeyStore ks=store();
        if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
        if(!create)throw new IOException("Session key unavailable");
        KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).setRandomizedEncryptionRequired(true).build());
        return g.generateKey();
    }
    synchronized void save(byte[] session)throws IOException{
        if(session==null||session.length==0||session.length>MAX)throw new IOException("Invalid session size");
        FileOutputStream out=null;
        try{
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key(true));c.updateAAD(AAD);
            byte[] iv=c.getIV(), encrypted=c.doFinal(session);
            if(iv.length!=12)throw new IOException("Unexpected IV");
            out=file.startWrite();out.write(1);out.write(iv);out.write(encrypted);file.finishWrite(out);out=null;
            // AtomicFile's implementation can log an unsuccessful rename. Confirm
            // the stored plaintext matches exactly before using rotated credentials.
            byte[] written=load();
            try{if(written==null||!java.security.MessageDigest.isEqual(session,written))throw new IOException("Session write unconfirmed");}
            finally{if(written!=null)java.util.Arrays.fill(written,(byte)0);}
        }catch(Exception e){if(out!=null)file.failWrite(out);throw new IOException("Session storage failed");}
    }
    synchronized byte[] load()throws IOException{
        if(!file.getBaseFile().exists()&&!new File(file.getBaseFile().getPath()+".bak").exists())return null;
        try(InputStream in=file.openRead();ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buffer=new byte[4096];int n;
            while((n=in.read(buffer))!=-1){if(out.size()+n>MAX+29)throw new IOException("Invalid vault size");out.write(buffer,0,n);}
            byte[] data=out.toByteArray();
            if(data.length<30||data[0]!=1)throw new IOException("Invalid vault format");
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,data,1,12));c.updateAAD(AAD);
            return c.doFinal(data,13,data.length-13);
        }catch(Exception e){throw new IOException("Stored session unavailable; sign in again");}
    }
    synchronized void clear()throws IOException{
        boolean keyRemoved=false,filesRemoved=false;
        try{KeyStore ks=store();if(ks.containsAlias(ALIAS))ks.deleteEntry(ALIAS);keyRemoved=!ks.containsAlias(ALIAS);}
        catch(Exception ignored){}
        try{
            file.delete();
            File base=file.getBaseFile();
            filesRemoved=!base.exists()&&!new File(base.getPath()+".bak").exists()&&!new File(base.getPath()+".new").exists();
        }catch(Exception ignored){}
        if(!keyRemoved&&!filesRemoved)throw new IOException("Session removal failed");
    }
}
