# TaskFlow

A visual Kanban-style task management SaaS built with Next.js 14, Supabase, and Tailwind CSS.

## Features

- **Workspaces**: Create and manage team workspaces
- **Members**: Invite team members via shareable links
- **Projects**: Organize work into multiple project boards
- **Kanban Boards**: Visual task management with drag-and-drop
- **Real-time Updates**: Optimistic UI updates for smooth experience

## Tech Stack

- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS
- **Drag & Drop**: @dnd-kit
- **Backend**: Supabase (Auth, Database, RLS)
- **Deployment**: Netlify

## Getting Started

### Prerequisites

- Node.js 18+
- npm or pnpm
- Supabase account

### 1. Install Dependencies

```bash
cd taskflow
npm install
```

### 2. Set Up Supabase

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Go to SQL Editor and run the migration file: `supabase/migrations/001_initial_schema.sql`
3. Copy your project URL and anon key from Settings > API

### 3. Configure Environment Variables

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
taskflow/
├── src/
│   ├── app/                  # Next.js App Router pages
│   │   ├── (auth)/           # Login, Register pages
│   │   ├── (protected)/      # Dashboard, Workspace, Project pages
│   │   └── invite/           # Invitation acceptance
│   ├── components/
│   │   ├── board/            # Kanban board components
│   │   ├── ui/               # Reusable UI components
│   │   └── shared/           # Shared components (Header, etc.)
│   ├── hooks/                # Custom React hooks
│   └── lib/
│       ├── supabase/         # Supabase client setup
│       ├── types.ts          # TypeScript types
│       └── utils.ts          # Utility functions
├── supabase/
│   └── migrations/           # Database migrations
└── public/                   # Static assets
```

## Database Schema

- **profiles**: User profiles (extends auth.users)
- **workspaces**: Team workspaces
- **workspace_members**: User-workspace relationships
- **invitations**: Invitation tokens
- **projects**: Project boards within workspaces
- **columns**: Board columns
- **tasks**: Task cards

All tables have Row Level Security (RLS) enabled.

## Deployment

### Netlify

1. Connect your GitHub repository to Netlify
2. Set environment variables in Netlify dashboard
3. Deploy!

Build settings:
- Build command: `npm run build`
- Publish directory: `.next`

## License

MIT
