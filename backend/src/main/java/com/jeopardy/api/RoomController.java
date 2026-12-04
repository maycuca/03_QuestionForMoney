package com.jeopardy.api;

import com.jeopardy.domain.RoomSnapshot;
import com.jeopardy.service.RoomService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/rooms")
public class RoomController {

    public record CreateRoomRequest(String boardId) {}

    public record JoinHostRequest(
            @NotBlank(message = "El nombre es obligatorio.")
            @Size(min = 2, max = 24, message = "El nombre debe tener entre 2 y 24 caracteres.")
            String displayName,
            String reconnectToken
    ) {}

    public record JoinParticipantRequest(
            @NotBlank(message = "El nombre es obligatorio.")
            @Size(min = 2, max = 24, message = "El nombre debe tener entre 2 y 24 caracteres.")
            String displayName
    ) {}

    private final RoomService roomService;

    public RoomController(RoomService roomService) {
        this.roomService = roomService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomService.RoomAuthResult createRoom(@RequestBody(required = false) CreateRoomRequest request) {
        String boardId = request != null ? request.boardId() : null;
        return roomService.createRoom(boardId);
    }

    @PostMapping("/{hostPin}/join-host")
    @ResponseStatus(HttpStatus.CREATED)
    public RoomService.RoomAuthResult joinHost(
            @PathVariable String hostPin,
            @Valid @RequestBody JoinHostRequest request
    ) {
        return roomService.joinHost(hostPin, request.displayName(), request.reconnectToken());
    }

    @PostMapping("/{pin}/join")
    @ResponseStatus(HttpStatus.CREATED)
    public RoomService.RoomAuthResult joinRoom(
            @PathVariable String pin,
            @Valid @RequestBody JoinParticipantRequest request
    ) {
        return roomService.joinRoom(pin, request.displayName());
    }

    @GetMapping("/{pin}")
    public RoomSnapshot getRoomSnapshot(
            @PathVariable String pin,
            @RequestHeader(value = "X-Participant-Token", required = false) String token
    ) {
        return roomService.getSnapshot(pin, token);
    }
}
