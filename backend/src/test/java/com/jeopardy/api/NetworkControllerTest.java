package com.jeopardy.api;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class NetworkControllerTest {

    @Autowired
    private NetworkController networkController;

    @Test
    void returnsNetworkInfoWithoutThrowing() {
        NetworkController.NetworkInfo info = networkController.getNetworkInfo();
        assertThat(info).isNotNull();
        if (info.lanIp() != null) {
            assertThat(info.lanIp()).doesNotStartWith("127.");
        }
    }
}
