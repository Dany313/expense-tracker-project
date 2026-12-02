# Backend Expense Tracker: build multi-stage (contesto di build = cartella backend/)
FROM --platform=$BUILDPLATFORM eclipse-temurin:25-jdk-noble AS builder
WORKDIR /workspace

# Prima solo wrapper e pom: le dipendenze restano in cache finché il pom non cambia
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw -q dependency:go-offline

COPY src src
RUN ./mvnw -q clean package -DskipTests

FROM eclipse-temurin:25-jre-noble
WORKDIR /app
COPY --from=builder /workspace/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
