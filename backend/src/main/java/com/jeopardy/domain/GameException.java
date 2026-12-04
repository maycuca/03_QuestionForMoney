package com.jeopardy.domain;

import org.springframework.http.HttpStatus;

public class GameException extends RuntimeException {

    private final String code;
    private final HttpStatus status;

    public GameException(String code, HttpStatus status, String message) {
        super(message);
        this.code = code;
        this.status = status;
    }

    public String getCode() {
        return code;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public static GameException badRequest(String code, String message) {
        return new GameException(code, HttpStatus.BAD_REQUEST, message);
    }

    public static GameException unauthorized(String message) {
        return new GameException("UNAUTHORIZED", HttpStatus.UNAUTHORIZED, message);
    }

    public static GameException forbidden(String message) {
        return new GameException("FORBIDDEN", HttpStatus.FORBIDDEN, message);
    }

    public static GameException notFound(String code, String message) {
        return new GameException(code, HttpStatus.NOT_FOUND, message);
    }

    public static GameException conflict(String code, String message) {
        return new GameException(code, HttpStatus.CONFLICT, message);
    }
}
