package com.jeopardy.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Reenvía las rutas SPA de React al index.html embebido cuando la app corre
 * empaquetada dentro del JAR de Spring Boot bajo el contexto /questionsForMoney.
 */
@Controller
public class SpaForwardController {

    @GetMapping(value = {
            "/",
            "/join",
            "/join/host",
            "/tv/{pin}",
            "/host/{pin}",
            "/play/{pin}"
    })
    public String forwardToIndex() {
        return "forward:/index.html";
    }
}
