# Stage 1: Build with Maven & JDK 21
FROM maven:3.9.6-eclipse-temurin-21-alpine AS build
WORKDIR /app

# Use Google's official Maven Central mirror to avoid HTTP 429 on shared build IPs
RUN mkdir -p /root/.m2 && printf '<settings><mirrors><mirror><id>google-maven-central</id><name>GCS Maven Central mirror</name><url>https://maven-central.storage-download.googleapis.com/maven2/</url><mirrorOf>central</mirrorOf></mirror></mirrors></settings>\n' > /root/.m2/settings.xml

# Cache Maven dependencies in a separate layer (only re-runs when pom.xml changes)
COPY pom.xml .
RUN mvn dependency:resolve dependency:resolve-plugins -B -Dmaven.wagon.http.retryHandler.count=5

# Copy source and build (reuses cached dependencies from the layer above)
COPY src ./src
RUN mvn clean package -DskipTests -B -Dmaven.wagon.http.retryHandler.count=5

# Stage 2: Run with JRE 21
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["sh", "-c", "java -Xmx380m -Xms128m -Dserver.port=${PORT:-8081} -jar app.jar"]

