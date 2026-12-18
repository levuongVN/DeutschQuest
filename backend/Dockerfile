# Multi-stage Dockerfile for DeutschQuest.Api (.NET 10 LTS, non-root, Render Free compatible)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Directory.Build.props ./
COPY backend/DeutschQuest.Domain/DeutschQuest.Domain.csproj backend/DeutschQuest.Domain/
COPY backend/DeutschQuest.Application/DeutschQuest.Application.csproj backend/DeutschQuest.Application/
COPY backend/DeutschQuest.Infrastructure/DeutschQuest.Infrastructure.csproj backend/DeutschQuest.Infrastructure/
COPY backend/DeutschQuest.Api/DeutschQuest.Api.csproj backend/DeutschQuest.Api/

RUN dotnet restore backend/DeutschQuest.Api/DeutschQuest.Api.csproj

COPY backend/ backend/
RUN dotnet publish backend/DeutschQuest.Api/DeutschQuest.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

ENV PORT=8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["sh", "-c", "exec dotnet DeutschQuest.Api.dll --urls http://0.0.0.0:${PORT:-8080}"]
