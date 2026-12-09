# Pocket Bank backend

Spring Boot REST API for Pocket Bank. See the [main README](../README.md) for the whole system and [docs/api](../docs/api/README.md) for every endpoint.

## Versions

| Tool | Version | Pinned in |
|---|---|---|
| Java | 21 (Eclipse Temurin) | `pom.xml` `java.version` + Maven Enforcer `[21,)` |
| Spring Boot | 4.2.0 | `pom.xml` parent |
| Maven | 3.10.2 | `.mvn/wrapper/maven-wrapper.properties` (run `./mvnw`, no install needed) |
| MySQL | 8.4 LTS | `TestcontainersConfiguration` (tests), `infra/docker-compose.yml` (dev) |

Generated with [Spring Initializr](https://start.spring.io) on 9 December 2026: Maven, Java 21, group `com.pocketbank`, dependencies `web, security, oauth2-resource-server, data-jpa, flyway, mysql, validation, actuator, testcontainers`.

## Run the tests

Needs Docker running (Testcontainers starts a real MySQL).

```bash
JAVA_HOME=$(/usr/libexec/java_home -v 21) ./mvnw verify
```

## Run the app

Port **8090**. Health check: <http://localhost:8090/actuator/health>.

```bash
# Against a throwaway MySQL in Docker (no setup needed)
JAVA_HOME=$(/usr/libexec/java_home -v 21) ./mvnw spring-boot:test-run
```

Running against the Docker Compose database with the `dev` profile is added in Milestone 0, Task 3.
