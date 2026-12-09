FROM maven:3.9.9-eclipse-temurin-17-alpine AS build
WORKDIR /app
COPY pom.xml ./
RUN mvn dependency:go-offline -B
COPY src src
RUN mvn clean package -DskipTests -B

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN addgroup -S stilo && adduser -S stilo -G stilo
RUN mkdir -p /app/uploads && chown stilo:stilo /app/uploads
COPY --from=build /app/target/*.jar app.jar
USER stilo
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
