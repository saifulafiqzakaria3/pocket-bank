package com.pocketbank;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.RestClient;

/**
 * Starts the whole application on a random port, against a real MySQL in Docker,
 * and calls it over HTTP exactly like a client would.
 */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class HealthEndpointTest {

    @LocalServerPort
    private int port;

    private RestClient http;

    @BeforeEach
    void setUp() {
        http = RestClient.builder()
                .baseUrl("http://localhost:" + port)
                // Don't throw on 4xx/5xx: the tests assert on the status themselves.
                .defaultStatusHandler(status -> true, (request, response) -> { })
                .build();
    }

    @Test
    void healthIsPublicAndUp() {
        ResponseEntity<Map<String, Object>> response = getJson("/actuator/health");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        // Exact body, the one documented in docs/api/README.md. Any extra field fails.
        // "groups" lists the Kubernetes probe URLs (names only, no details).
        assertThat(response.getBody()).isEqualTo(
                Map.of("status", "UP", "groups", List.of("liveness", "readiness")));
    }

    @Test
    void healthHidesComponentDetailsOutsideDev() {
        // No profile is active here, like production. Components (db, disk, ping) reveal
        // the database product and free disk space, so only the dev profile may show them.
        assertThat(getJson("/actuator/health").getBody()).doesNotContainKey("components");
    }

    @Test
    void kubernetesProbesArePublicAndUp() {
        for (String probe : List.of("/actuator/health/liveness", "/actuator/health/readiness")) {
            ResponseEntity<Map<String, Object>> response = getJson(probe);

            assertThat(response.getStatusCode()).as(probe).isEqualTo(HttpStatus.OK);
            assertThat(response.getBody()).as(probe).isEqualTo(Map.of("status", "UP"));
        }
    }

    @Test
    void apiRequiresAuthentication() {
        ResponseEntity<Void> response = http.get()
                .uri("/api/v1/anything")
                .retrieve()
                .toBodilessEntity();

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    private ResponseEntity<Map<String, Object>> getJson(String uri) {
        return http.get()
                .uri(uri)
                .retrieve()
                .toEntity(new ParameterizedTypeReference<>() { });
    }
}
