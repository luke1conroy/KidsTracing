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
}
