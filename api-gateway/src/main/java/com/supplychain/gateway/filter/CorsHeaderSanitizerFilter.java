package com.supplychain.gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;

/**
 * Post-routing global filter that removes duplicate CORS response headers
 * (for example, if a downstream service emits "*" alongside the gateway's origin).
 * Browsers reject responses containing multiple Access-Control-Allow-Origin values.
 */
@Component
public class CorsHeaderSanitizerFilter implements GlobalFilter, Ordered {

    /**
     * Runs after the downstream service responds and deduplicates CORS headers
     * before Netty writes the final HTTP response back to the browser.
     *
     * @param exchange current server web exchange
     * @param chain remaining gateway filters
     * @return reactive completion signal
     */
    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        return chain.filter(exchange).then(Mono.fromRunnable(() -> {
            HttpHeaders headers = exchange.getResponse().getHeaders();

            // Keep only one Access-Control-Allow-Origin header, preferring the specific origin over "*"
            List<String> origins = headers.get(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN);
            if (origins != null && origins.size() > 1) {
                String preferred = origins.stream()
                        .filter(o -> !"*".equals(o))
                        .findFirst()
                        .orElse(origins.get(0));
                headers.set(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, preferred);
            }

            // Ensure Access-Control-Allow-Credentials appears at most once
            List<String> credentials = headers.get(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS);
            if (credentials != null && credentials.size() > 1) {
                headers.set(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, credentials.get(0));
            }
        }));
    }

    /**
     * Order 1 places this filter after NettyWriteResponseFilter (-1) on the request path,
     * so its .then(...) callback executes before Netty commits the response on the return path.
     *
     * @return filter precedence order (1)
     */
    @Override
    public int getOrder() {
        return 1;
    }
}
