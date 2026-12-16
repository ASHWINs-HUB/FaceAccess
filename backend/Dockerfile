FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /source
COPY pom.xml ./
COPY src/main src/main
RUN --mount=type=secret,id=maven_settings --mount=type=secret,id=java_trust if [ -f /run/secrets/java_trust ]; then export MAVEN_OPTS="-Djavax.net.ssl.trustStore=/run/secrets/java_trust"; fi; if [ -f /run/secrets/maven_settings ]; then export MAVEN_ARGS="-s /run/secrets/maven_settings"; fi; mvn -B -DskipTests package
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /source/target/backend-*.jar /app/server.jar
USER 10001
ENTRYPOINT ["java","-Djava.awt.headless=true","-jar","/app/server.jar"]
