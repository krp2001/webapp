# Health Check API - Cloud Native Application

## Assignment 01
A production-ready, cloud-native backend API that implements comprehensive health check endpoints for monitoring application availability and database connectivity. Built following industry best practices for security, reliability, and maintainability.

## Technology Stack
- **Runtime**: Node.js 18+ (v20.17.0 tested)
- **Framework**: Express.js 4.x
- **Database**: MySQL 8.0+ (WAMP/MySQL compatible)
- **ORM**: Sequelize 6.x with automatic migrations

## Installation & Setup

### 1. Environment Preparation
```bash
# Clone/extract the project
cd katha_patel_002475655_01

# Verify Node.js version
node --version  # Should be 18.0.0 or higher

# Install dependencies
npm install
```

### 2. Database Configuration

#### Using WAMP 
1. Start WAMP server
2. Ensure MySQL service is running (WAMP icon should be green)
3. Access phpMyAdmin via WAMP menu
4. Execute database setup commands


### 3. Application Startup
```bash
# Start the application
npm start

# Verify startup success
# Look for: "Server started successfully" in console output
```

## API Documentation

### Health Check Endpoints

#### `/healthz` - Basic Health Check
- **Method**: GET only
- **Purpose**: Database connectivity verification with minimal response
- **Response**: Empty body with HTTP status codes
- **Use Case**: Load balancer health checks, Kubernetes liveness probes

```bash
# Success (database available)
curl -v http://localhost:8080/healthz
# Returns: 200 OK with empty body

# Failure (database unavailable)
curl -v http://localhost:8080/healthz  
# Returns: 503 Service Unavailable with empty body
```

#### `/health` & `/api/health` - Detailed Health Status (RESTful API)
- **Method**: GET only
- **Purpose**: Comprehensive service status with JSON response
- **Response**: Detailed JSON with service metrics
- **Use Case**: Monitoring dashboards, health status reporting

```bash
# Detailed health information
curl -v http://localhost:8080/health
# Returns: JSON with service status, database connectivity, uptime
```

### Response Status Codes
| Code | Condition | Description |
|------|-----------|-------------|
| 200 OK | Database connection successful | Service is healthy and operational |
| 400 Bad Request | Request contains payload | Health endpoints must not include request body |
| 405 Method Not Allowed | Non-GET method used | Only GET requests are supported |
| 503 Service Unavailable | Database connection failed | Service cannot handle requests |


