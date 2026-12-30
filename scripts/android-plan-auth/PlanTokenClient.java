package mandarin.auth;

import java.io.IOException;

/** Not a Capacitor plugin. Never expose token/session objects to a WebView. */
final class PlanTokenClient {
    private final PlanTokenHttp http;
    PlanTokenClient(){this(new PlanTokenHttp());}
    PlanTokenClient(PlanTokenHttp http){this.http=http;}
    PlanTokenValidation.Session complete(PlanAuthorization.Exchange exchange,String expectedSubject)throws IOException{
        String tokenResponse=http.exchange(exchange);
        return PlanTokenValidation.validate(tokenResponse,http.keys(),exchange.clientId,exchange.nonce,expectedSubject);
    }
    PlanTokenValidation.Session refresh(PlanTokenValidation.Session prior)throws IOException{
        // Resolve verification keys before rotating the refresh token. A network failure
        // retrieving keys must never invalidate the last known renewable credential.
        String keys=http.keys();
        return PlanTokenValidation.refresh(http.refresh(prior),keys,prior);
    }
    void revoke(PlanTokenValidation.Session prior)throws IOException{http.revoke(prior);}
}
