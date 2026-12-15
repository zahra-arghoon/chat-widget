🟢 New user
Admin
  │
  ▼
POST /sites/:id/members
  │
  ▼
UserInvite created
  │
  ▼
Email:
"Create your Goftino account"
  │
  ▼
/accept-invite?token=...
  │
  ▼
Name + Password
  │
  ▼
POST /auth/complete-invite
  │
  ├── validate invite
  ├── create User
  ├── create SiteMember
  ├── mark invite accepted
  └── issue JWT
          │
          ▼
       Dashboard


🔵 Existing user
Admin
  │
  ▼
POST /sites/:id/members
  │
  ▼
UserInvite created
  │
  ▼
Email:
"You already have an account. Log in to accept."
  │
  ▼
/login?inviteToken=...
  │
  ▼
Login
  │
  ▼
JWT
  │
  ▼
POST /auth/accept-invite
  │
  ├── validate invite
  ├── verify invite.email === user.email
  ├── create/restore SiteMember
  └── mark invite accepted
          │
          ▼
       Dashboard