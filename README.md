# My City Watch

**Nigeria-first community networking, civic safety, trust and public accountability platform.**

My City Watch is an early-stage technology project designed to connect communities, improve access to safety information, strengthen information credibility, and promote transparency in public development across Nigeria.

The platform is being developed incrementally, with a long-term vision of supporting communities across Nigeria and the Nigerian diaspora.

## Four Product Pillars

1. **Community Networking** – Community rooms, user profiles, posts, comments, reactions, friendships and messaging.
2. **Safety and Incident Intelligence** – Community safety reports, incident information and geographically relevant alerts.
3. **Trust, Media Provenance and Verification** – Source tracking, evidence-based location information, verification statuses and correction history.
4. **Government Development and Public Accountability** – Public project updates, citizen observations and transparent development tracking.

## Current Technology Stack

- **Backend:** NestJS
- **Programming Language:** TypeScript
- **Runtime:** Node.js
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Authentication:** JWT and Passport
- **Password Hashing:** bcrypt
- **Input Validation:** class-validator and class-transformer
- **Version Control:** Git

## Development Progress

This project is under active development.

### Implemented and tested

- Local development environment setup.
- NestJS backend project.
- PostgreSQL database connection.
- Prisma ORM integration.
- Initial Reports CRUD foundation.
- Database migrations and schema management.
- Initial social MVP database foundation.
- User registration and login endpoints.
- Password hashing with bcrypt.
- JWT access-token authentication.
- Refresh-token generation, storage as hashes, rotation and revocation logic.
- Authenticated user profile endpoint.
- Logout and logout-all endpoints.
- Backend compilation/build verification.

### Database foundation

The current database schema includes foundations for:

- Users and states.
- Nigeria, State and FCT rooms.
- Room memberships.
- Posts and comments.
- Reactions and sharing.
- Friend requests and friendships.
- Following.
- Post reporting.
- Refresh-token sessions.

**Note:** Having database models does not mean all corresponding application features or APIs are complete.

### Currently planned or under development

- Complete social networking APIs.
- Room membership and access controls.
- Friend suggestions and friend management.
- Direct messaging.
- Notifications.
- Cross-state post tagging and shared state-feed distribution.
- Structured incident reporting and verification.
- Geographic safety distribution.
- Travel corridor alerts.
- Media uploads and management.
- Web and mobile applications.
- Administration and moderation tools.

## Project Structure

- `docs/` – Technical specifications and documentation.
- `backend/` – Backend API and services.
- `web/` – Planned web applications and portals.
- `mobile/` – Planned Android and iOS applications.
- `design/` – UI/UX and design system.
- `infrastructure/` – Deployment and infrastructure configuration.
- `scripts/` – Development and maintenance scripts.

## Development Setup

### Prerequisites

- Node.js
- npm
- PostgreSQL

### Backend Setup

Navigate to the backend directory:

```bash
cd backend/mycitywatch-api
```

Install dependencies:

```bash
npm install
```

Create a local `.env` file using the environment variables documented in `.env.example` (when provided).

Configure your PostgreSQL database connection and JWT access-token secret locally.

Generate the Prisma client:

```bash
npx prisma generate
```

Apply database migrations:

```bash
npx prisma migrate dev
```

Build the backend:

```bash
npm run build
```

Start the development server:

```bash
npm run start:dev
```

**Security:** Never commit `.env` files, database passwords, JWT secrets or other credentials.

## Development Principles

- Build a usable product incrementally.
- Prioritise a functional MVP before advanced features.
- Test each module before expanding the system.
- Preserve database integrity.
- Protect user privacy and sensitive information.
- Maintain transparent development documentation.
- Use AI-assisted development responsibly, with code review, testing and continuous learning.

## Project Status

My City Watch is currently in its early backend development stage. The initial authentication and database foundations have been implemented and build-tested. The complete community platform, safety intelligence system and user-facing applications remain under development.

Contributions, technical feedback and collaboration are welcome as the project evolves.