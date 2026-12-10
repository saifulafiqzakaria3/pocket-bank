# Pocket Bank backend

Spring Boot REST API for Pocket Bank. See the [main README](../README.md) for the whole system and [docs/api](../docs/api/README.md) for every endpoint.

## Versions

| Tool | Version | Pinned in |
|---|---|---|
| Java | 21 (Eclipse Temurin) | `pom.xml` `java.version` + Maven Enforcer `[21,22)` (21 only) |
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

Against the long-lived Docker Compose database (data survives restarts):

```bash
# Once: create the git-ignored env file and set your own passwords
cp ../infra/.env.example ../infra/.env

# Start MySQL 8.4 on localhost:3307 and wait until it's healthy
docker compose -f ../infra/docker-compose.yml up -d --wait mysql

# Run the API with the dev profile (reads the DB password from ../infra/.env)
SPRING_PROFILES_ACTIVE=dev JAVA_HOME=$(/usr/libexec/java_home -v 21) ./mvnw spring-boot:run
```

Override any setting with environment variables: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`.

Stop MySQL with `docker compose -f ../infra/docker-compose.yml down` (add `-v` to delete its data).
