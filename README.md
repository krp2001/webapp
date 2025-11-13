# Health Check API - Cloud Native Applications

## Assignment 01
A production-ready, cloud-native backend API that implements comprehensive health check endpoints for monitoring application availability and database connectivity. Built following industry best practices for security, reliability, and maintainability.

## Technology Stack
- **Runtime**: Node.js 18+
- **Framework**: Express.js 4.x
- **Database**: MySQL 8.0+ (WAMP/MySQL compatible)
- **ORM**: Sequelize 6.x with automatic migrations

## Features
 
- User registration with duplicate email prevention
- Basic Authentication (no JWT, no sessions)
- BCrypt hashing with salt per password
- SNS publishing when a new user creates an account
- Email verification endpoint `/validateEmail`
- Tokens valid for 1 minute only
- Image upload and delete APIs (S3 integration)
- Audit fields (`account_created`, `account_updated`)
- Logging using Winston
- Custom metrics using StatsD → CloudWatch
- RDS MySQL with credentials retrieved from Secret Manager (KMS encrypted)
- CloudWatch Agent for logs and metrics
 
---

### AWS Requirements
- EC2 instance launched from Packer AMI
- Application Load Balancer with Route53 domain
- ACM SSL certificate for DEV
- Imported third-party SSL certificate for DEMO
- SNS topic
- Lambda email sender
- Auto Scaling Group and Launch Template
- Secret Manager entries for DB credentials (encrypted by KMS)
 
---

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
2. Ensure MySQL service is running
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






## Assignment 2  

    User and Product API

## Setup Instructions

### 1. Clone the Repository
```bash
git clone git@github.com:CloudCom9/webapp.git
cd webapp
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables

Create `.env` in the project root

For tests, create `.env.test`

### 4. Database Setup
```sql
CREATE DATABASE health_check_db;
CREATE DATABASE health_check_db_test;
```

---

## Build & Run Instructions

### Development
```bash
npm start
```
Server starts at `http://localhost:8080`.

### Health Check
```bash
curl -i http://localhost:8080/healthz
```
- **200 OK** → Database available
- **503 Service Unavailable** → Database unreachable

---

## API Endpoints

### Health Check
- **GET** `/healthz` → System health status (public)

### Users
- **POST** `/v1/user` → Create account (email + password required)
- **GET** `/v1/user/{id}` → Get user info (auth required, own account only)
- **PUT** `/v1/user/{id}` → Update user (first/last name, password only)

### Products  
- **POST** `/v1/product` → Create product (auth required)
- **GET** `/v1/product/{id}` → Get product details
- **PUT** `/v1/product/{id}` → Replace product (owner only)
- **PATCH** `/v1/product/{id}` → Partial update (owner only)
- **DELETE** `/v1/product/{id}` → Delete product (owner only)

### Authentication
All protected endpoints require:
```bash
Authorization: Basic <base64-encoded-email:password>
```

---

## Testing Procedures

### Run All Tests
```bash
npm test
```
---

## Deployment Instructions

### Local Deployment
1. Install MySQL locally (via WAMP, MAMP, or Docker)
2. Configure `.env` with database credentials
3. Run: `npm start`


## Troubleshooting

### Common Issues

**Database Connection Failed**
```bash
Error: connect ECONNREFUSED 127.0.0.1:3306
```
Ensure MySQL service is running and credentials are correct

**Port Already in Use**  
```bash
Error: listen EADDRINUSE :::8080
```
Change PORT in `.env` or terminate process using the port

**Test Failures**
```bash
Authentication errors in tests
```
Verify test database exists and environment variables are set

**Module Not Found**
```bash
Cannot find module 'package-name'
```
Run `npm install` to install dependencies

## Assignment 3: Integration Testing

### Testing Stack
- **Library**: SuperTest (Node.js)
- **Runner**: Jest

### Running Tests
```bash
npm test                    # All tests
npm run test:integration    # Integration tests only
npm run test:unit          # Unit tests only
npm run test:coverage      # With coverage report
```
### GitHub Actions

**Setup Instructions:**

1. **Create workflow file:**
   ```bash
   mkdir -p .github/workflows
   ```
   Create `.github/workflows/ci.yml` (see file in repository)

2. **The workflow:**
   - Triggers on pull requests to `main`
   - Runs on Ubuntu latest with Node.js 20.x
   - Sets up MySQL 8.0 service container
   - Installs dependencies and runs `npm test`
   - Fails if any tests fail

3. **Configure branch protection** (GitHub Settings → Branches):
   - Require pull request before merging
   - Require status checks to pass (`test`)
   - Require branches to be up to date
   - Include administrators
   - Disable force pushes and deletions

### Development Workflow
```bash
# 1. Create feature branch
git checkout -b feature/feature-branch

# 2. Make changes and test locally
npm test

# 3. Push and create PR
git push origin feature/feature-branch

# 4. GitHub Actions runs tests automatically
# 5. Merge after tests pass
```

### Test Database Safety
Tests verify correct database before running:
- Uses `webapp_test` database (never touches `health_check_db`)
- Tests abort if wrong database detected
- See `.env.test` for configuration

# Assignment 04

Automated deployment script for Node.js REST API application on Ubuntu 24.04 LTS.

## Prerequisites

- Ubuntu 24.04 LTS
- Root/sudo access
- Files: `setup.sh`

## Setup Instructions

### 1. Upload Files to Server

```bash
scp -i /path/to/key webapp.zip root@server-ip:/root/
scp -i /path/to/key setup.sh root@server-ip:/root/
scp -i /path/to/key db_cred.env root@server-ip:/root/
```

### 2. SSH into Server

```bash
ssh -i /path/to/key root@server-ip
```

### 3. Run Setup Script

```bash
chmod +x setup.sh
sudo ./setup.sh
```

**The script will:**
- Update system packages
- Install MySQL and Node.js 20.x
- Create database `csye6225_db` and user
- Create application user `webapp` and group `csye6225`
- Deploy files to `/opt/csye6225/`
- Install npm dependencies
- Start application automatically



# Assignment06

## API Endpoints

### Image Management
```
POST   /v1/product/{productId}/image            # Upload image (auth required)
GET    /v1/product/{productId}/image            # Get all images (auth required)
GET    /v1/product/{productId}/image/{imageId}  # Get image (auth required)
DELETE /v1/product/{productId}/image/{imageId}  # Delete image (auth required)
```

## Authentication
Basic Authentication required for protected endpoints:
```
Authorization: Basic <base64(email:password)>
```

## Key Features
- **Security**: BCrypt password hashing, owner-based authorization
- **S3 Storage**: Images stored at `{userId}/{productId}/{timestamp}_{filename}`
- **IAM Role**: Uses EC2 instance profile (no hardcoded credentials)
- **Validation**: Email-only usernames, unique emails, image file types (JPEG, JPG, PNG)
- **Hard Delete**: Removes from both database and S3


## Database Schema
- **users**: id, email, password (hashed), first_name, last_name
- **products**: id, name, sku, quantity, owner_user_id
- **images**: id, product_id, owner_user_id, s3_bucket, s3_key, file_name

---

## AMI Build Instructions (Packer)
 
```bash
packer init .
packer fmt .
packer validate .
packer build .
```
 
AMI includes:
 
- Node.js runtime  
- CloudWatch agent  
- Application code + configs  
- `webapp.service` systemd auto-start service  
 
---

## CI/CD Pipeline (GitHub Actions)
 
Triggered on pull request merge:
 
- Run unit tests  
- Validate Packer template  
- Build webapp artifact  
- Build AMI in DEV AWS account  
- Share AMI with DEMO AWS account  
- Switch AWS CLI credentials  
- Update Launch Template to latest AMI  
- Trigger Auto Scaling Group instance refresh  
- Wait for refresh completion  
- Exit with success/failure matching instance refresh result  
 
Zero manual work required.
 
---