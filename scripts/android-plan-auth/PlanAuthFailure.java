package mandarin.auth;

import java.io.IOException;

/** Only fixed codes are exposed to the UI; never provider bodies, JWTs or exception details. */
final class PlanAuthFailure extends IOException {
    final String code;
    PlanAuthFailure(String code) {
        super("ChatGPT sign-in failed");
        this.code=code;
    }
    static String safeCode(Exception error,String fallback) {
        if(error instanceof PlanAuthFailure) return ((PlanAuthFailure)error).code;
        return fallback;
    }
}
