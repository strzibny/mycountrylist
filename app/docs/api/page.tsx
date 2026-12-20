import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/seo'
import Link from 'next/link'
import { KeyRound } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = pageMetadata({
  title: 'API',
  description: 'Manage your country lists from scripts and other apps with the MyCountryList API.',
  path: '/docs/api',
})

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://mycountrylist.com'

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.85em] text-white">{children}</code>
}

function Pre({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/90">
      {children.trim()}
    </pre>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <h2 className="text-xl font-semibold text-white">
        <a href={`#${id}`} className="hover:underline">{title}</a>
      </h2>
      {children}
    </section>
  )
}

const METHOD_COLORS: Record<string, string> = {
  GET: 'bg-blue-500/20 text-blue-300',
  POST: 'bg-green-500/20 text-green-300',
  PATCH: 'bg-amber-500/20 text-amber-300',
  DELETE: 'bg-red-500/20 text-red-300',
}

function Endpoint({
  id, method, path, title, children,
}: { id: string; method: string; path: string; title: string; children: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24 space-y-3 rounded-lg border border-white/10 bg-white/5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded px-2 py-0.5 font-mono text-xs font-semibold ${METHOD_COLORS[method]}`}>{method}</span>
        <code className="font-mono text-sm text-white">{path}</code>
      </div>
      <p className="font-medium text-white">{title}</p>
      <div className="space-y-3 text-sm text-white/70">{children}</div>
    </div>
  )
}

function Fields({ rows }: { rows: [name: string, type: string, description: React.ReactNode][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-white/10 text-white/40">
            <th className="py-2 pr-4 font-medium">Field</th>
            <th className="py-2 pr-4 font-medium">Type</th>
            <th className="py-2 font-medium">Description</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, type, description]) => (
            <tr key={name} className="border-b border-white/5 align-top">
              <td className="py-2 pr-4 font-mono text-xs text-white">{name}</td>
              <td className="py-2 pr-4 font-mono text-xs text-white/50 whitespace-nowrap">{type}</td>
              <td className="py-2 text-white/70">{description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const NAV = [
  ['authentication', 'Authentication'],
  ['errors', 'Errors and limits'],
  ['objects', 'Objects'],
  ['lists', 'Lists'],
  ['countries', 'Countries'],
  ['regions', 'States and regions'],
  ['public', 'Public lists'],
] as const

export default function ApiDocsPage() {
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <SiteHeader sticky />

      <div className="max-w-5xl mx-auto px-6 pt-12 text-center">
        <h1 className="text-3xl font-bold text-white mb-3">API</h1>
        <p className="text-white/60 max-w-lg mx-auto">
          Everything you can do with your lists in the app, you can do over HTTP: create lists,
          rename them, share them, and add or remove countries. Requests and responses are JSON.
        </p>
        <Link href="/?settings=api-keys" className="inline-block mt-6">
          <Button variant="outline" className="bg-white/10 border-transparent text-white hover:bg-gray-700 hover:text-white">
            <KeyRound className="h-4 w-4" />
            Get an API key
          </Button>
        </Link>
      </div>

      <div className="mx-auto flex max-w-5xl gap-10 px-6 py-12">
        <nav className="hidden w-44 shrink-0 md:block">
          <ul className="sticky top-24 space-y-2 text-sm">
            {NAV.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="text-white/60 hover:text-white transition-colors">{label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <main className="min-w-0 flex-1 space-y-12">
          <div className="space-y-3">
            <Pre>{`
curl ${BASE_URL}/api/lists \\
  -H "x-api-key: mcl_your_key"
`}</Pre>
          </div>

          <Section id="authentication" title="Authentication">
            <p className="text-white/70">
              Create a key under <Link href="/?settings=api-keys" className="text-blue-400 hover:text-blue-300 hover:underline">Settings → API keys</Link>.
              The key is shown once, so store it somewhere safe. Send it with every request, either as a header of its own
              or as a bearer token:
            </p>
            <Pre>{`
x-api-key: mcl_your_key
Authorization: Bearer mcl_your_key
`}</Pre>
            <p className="text-white/70">
              A key acts as you, on your lists only. It can&apos;t sign in to the app, change your profile or create
              more keys. Revoke a key in settings at any time; requests with it fail straight away.
            </p>
          </Section>

          <Section id="errors" title="Errors and limits">
            <p className="text-white/70">
              Errors come back with a matching status code and a JSON body with a message:
            </p>
            <Pre>{`{ "error": "List not found" }`}</Pre>
            <Fields rows={[
              ['400', 'Bad Request', 'The body isn\'t a JSON object, a field is missing or invalid, or a group_id isn\'t one of the list\'s groups.'],
              ['401', 'Unauthorized', 'No key, or the key is invalid, revoked or expired.'],
              ['404', 'Not Found', 'The list or country doesn\'t exist, or isn\'t yours.'],
              ['409', 'Conflict', 'The country is already in that group, or a group you\'re removing still has countries.'],
              ['429', 'Too Many Requests', <>Over the rate limit. Wait the number of seconds in the <Code>Retry-After</Code> header.</>],
            ]} />
            <p className="text-white/70">
              Each key can make <strong className="text-white">100 requests a minute</strong>. To add many countries at once, send them in one
              request when you <a href="#create-list" className="text-blue-400 hover:text-blue-300 hover:underline">create the list</a>.
            </p>
          </Section>

          <Section id="objects" title="Objects">
            <h3 className="font-semibold">List</h3>
            <Fields rows={[
              ['id', 'string', 'UUID.'],
              ['user_id', 'string', 'Your user id.'],
              ['name', 'string', 'Name of the list.'],
              ['slug', 'string | null', <>Last part of the list&apos;s public address, <Code>/@username/slug</Code> (once you&apos;ve chosen a username in Settings; until then it&apos;s <Code>/directory/:id</Code>). Unique among your lists. While the list isn&apos;t public it follows the list&apos;s name.</>],
              ['description', 'string | null', 'Optional description.'],
              ['groups', 'Group[]', 'Groups that countries can be sorted into, e.g. “Visited” and “Want to go”.'],
              ['is_public', 'boolean', 'Anyone with the link can view the list.'],
              ['is_discoverable', 'boolean', 'The list also appears on the public Explore page. Requires is_public.'],
              ['created_at, updated_at', 'string', 'ISO 8601 timestamps in UTC.'],
              ['countries', 'Country[]', <>Only in <a href="#get-list" className="text-blue-400 hover:text-blue-300 hover:underline">GET /api/lists/:id</a>.</>],
              ['country_count', 'number', <>Only in <a href="#list-lists" className="text-blue-400 hover:text-blue-300 hover:underline">GET /api/lists</a>. Counts countries, not states.</>],
            ]} />

            <h3 className="pt-2 font-semibold">Group</h3>
            <Fields rows={[
              ['id', 'string', 'Any string you choose, unique within the list; countries refer to it as group_id.'],
              ['name', 'string', 'Shown in the legend.'],
              ['color', 'string', <>6-digit hex color, e.g. <Code>#22c55e</Code>. Countries in the group always have this color and change with it.</>],
            ]} />

            <h3 className="pt-2 font-semibold">Country</h3>
            <p className="text-sm text-white/70">One row of a list: a country, or a US state.</p>
            <Fields rows={[
              ['id', 'string', 'UUID of the row. Use it to update or remove the country.'],
              ['list_id', 'string', 'The list it belongs to.'],
              ['country_code', 'string', <>ISO 3166-1 alpha-2 code, e.g. <Code>FR</Code>.</>],
              ['region_code', 'string | null', <>Code of a region (a US state, a French region, ...), e.g. <Code>US-TX</Code> or <Code>FR-IDF</Code>. <Code>null</Code> for the country itself.</>],
              ['country_name', 'string', 'Display name. For a region, the region\'s name.'],
              ['notes', 'string | null', 'Your notes.'],
              ['color', 'string', <>The color it&apos;s drawn in, set for you: its group&apos;s color, or <Code>#ef4444</Code> outside a group. Countries have no color of their own.</>],
              ['group_id', 'string | null', 'Id of one of the list\'s groups, or null.'],
              ['created_at, updated_at', 'string', 'ISO 8601 timestamps in UTC.'],
            ]} />
          </Section>

          <Section id="lists" title="Lists">
            <Endpoint id="list-lists" method="GET" path="/api/lists" title="Get all your lists">
              <p>Most recently updated first. Countries aren&apos;t included; each list has a <Code>country_count</Code>.</p>
              <Pre>{`
{ "lists": [ { "id": "5aa682a2-…", "name": "Visited", "country_count": 24, … } ] }
`}</Pre>
            </Endpoint>

            <Endpoint id="create-list" method="POST" path="/api/lists" title="Create a list">
              <Fields rows={[
                ['name', 'string', 'Required, not blank.'],
                ['slug', 'string', 'Optional: lower-case letters, numbers and single hyphens, up to 60 characters. Made from the name when left out. 409 if another of your lists uses it.'],
                ['description', 'string', 'Optional.'],
                ['groups', 'Group[]', 'Optional.'],
                ['countries', 'object[]', <>Optional. Countries to add, with the same fields as <a href="#add-country" className="text-blue-400 hover:text-blue-300 hover:underline">adding a country</a>. Invalid entries and duplicates are skipped.</>],
              ]} />
              <Pre>{`
curl -X POST ${BASE_URL}/api/lists \\
  -H "x-api-key: mcl_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Europe",
    "groups": [{ "id": "visited", "name": "Visited", "color": "#22c55e" }],
    "countries": [
      { "country_code": "FR", "country_name": "France", "group_id": "visited" },
      { "country_code": "IT", "country_name": "Italy", "notes": "Rome, 2024" }
    ]
  }'
`}</Pre>
              <p>Returns <Code>201</Code> with <Code>{'{ "list": List }'}</Code>.</p>
            </Endpoint>

            <Endpoint id="get-list" method="GET" path="/api/lists/:id" title="Get a list with its countries">
              <Pre>{`
{ "list": { "id": "5aa682a2-…", "name": "Europe", …, "countries": [ Country, … ] } }
`}</Pre>
            </Endpoint>

            <Endpoint id="update-list" method="PATCH" path="/api/lists/:id" title="Update a list">
              <p>Send only the fields you want to change.</p>
              <Fields rows={[
                ['name', 'string', 'New name. Can\'t be blank.'],
                ['slug', 'string', 'New address for the list (see List). The old /@username/slug link stops working; /directory/:id keeps working. 409 if another of your lists uses it.'],
                ['description', 'string | null', 'New description; empty or null clears it.'],
                ['groups', 'Group[]', 'Replaces all groups. Each needs a unique id, a name and a hex color; countries follow a group\'s new color. A group that still has countries can\'t be removed (409): remove or move them first.'],
                ['is_public', 'boolean', 'Share by link. Setting it to false also makes the list undiscoverable.'],
                ['is_discoverable', 'boolean', 'Show on the Explore page. The list must be public, or become public in the same request.'],
              ]} />
              <Pre>{`
curl -X PATCH ${BASE_URL}/api/lists/5aa682a2-… \\
  -H "x-api-key: mcl_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{ "is_public": true }'
`}</Pre>
              <p>Returns <Code>{'{ "list": List }'}</Code>.</p>
            </Endpoint>

            <Endpoint id="delete-list" method="DELETE" path="/api/lists/:id" title="Delete a list">
              <p>Deletes the list and all its countries. Returns <Code>{'{ "success": true }'}</Code>.</p>
            </Endpoint>
          </Section>

          <Section id="countries" title="Countries">
            <Endpoint id="list-countries" method="GET" path="/api/lists/:id/countries" title="Get the countries in a list">
              <p>In the order they were added. Returns <Code>{'{ "countries": Country[] }'}</Code>.</p>
            </Endpoint>

            <Endpoint id="add-country" method="POST" path="/api/lists/:id/countries" title="Add a country">
              <Fields rows={[
                ['country_code', 'string', 'Required. ISO 3166-1 alpha-2, e.g. JP.'],
                ['country_name', 'string', 'Required. Display name.'],
                ['region_code', 'string', <>Optional. A region; see <a href="#regions" className="text-blue-400 hover:text-blue-300 hover:underline">States and regions</a>.</>],
                ['notes', 'string', 'Optional.'],
                ['group_id', 'string', 'Optional id of one of the list\'s groups; an unknown id is a 400.'],
              ]} />
              <Pre>{`
curl -X POST ${BASE_URL}/api/lists/5aa682a2-…/countries \\
  -H "x-api-key: mcl_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{ "country_code": "JP", "country_name": "Japan", "notes": "Spring 2027" }'
`}</Pre>
              <p>
                Returns <Code>201</Code> with <Code>{'{ "country": Country }'}</Code>, or <Code>409</Code> if
                the country is already in that group. A country can be in several groups: add it once per group
                (one row each), and it&apos;s drawn striped in their colors.
              </p>
            </Endpoint>

            <Endpoint id="update-country" method="PATCH" path="/api/lists/:id/countries/:countryId" title="Update a country">
              <p>
                <Code>:countryId</Code> is the row&apos;s <Code>id</Code>, not its country code. Send any of
                <Code>notes</Code> and <Code>group_id</Code>; <Code>null</Code> or an empty string clears a
                field. Moving a country into a group gives it the group&apos;s color, and out of one the
                default color. To change a country&apos;s color, move it to another group or recolor its group:
                sending a <Code>color</Code> other than the one it gets anyway is a <Code>400</Code>.
                US rows change group by removing and adding them.
                Returns <Code>{'{ "country": Country }'}</Code>.
              </p>
            </Endpoint>

            <Endpoint id="remove-country" method="DELETE" path="/api/lists/:id/countries/:countryId" title="Remove a country">
              <p>
                Removing a country also removes its states or regions in the same group. Returns <Code>{'{ "success": true }'}</Code>.
              </p>
            </Endpoint>
          </Section>

          <Section id="regions" title="States and regions">
            <p className="text-white/70">
              Lists can hold parts of some countries as well as whole countries. A region is a country row with a{' '}
              <Code>region_code</Code>; its name is filled in for you.
            </p>
            <ul className="list-disc space-y-1 pl-5 text-white/70">
              <li>
                <Code>US</Code>: the 50 states and Washington, D.C., e.g. <Code>US-CA</Code>, <Code>US-DC</Code>.
              </li>
              <li>
                <Code>CA</Code>: the 10 provinces and 3 territories, e.g. <Code>CA-QC</Code> (Quebec),{' '}
                <Code>CA-YT</Code> (Yukon).
              </li>
              <li>
                <Code>BR</Code>: the 26 states and the Federal District, e.g. <Code>BR-SP</Code> (São Paulo),{' '}
                <Code>BR-DF</Code> (Federal District).
              </li>
              <li>
                <Code>FR</Code>: the 13 regions, e.g. <Code>FR-IDF</Code> (Île-de-France), <Code>FR-COR</Code>{' '}
                (Corsica), and the overseas departments <Code>FR-GP</Code> (Guadeloupe), <Code>FR-MQ</Code>{' '}
                (Martinique), <Code>FR-GF</Code> (French Guiana), <Code>FR-RE</Code> (Réunion) and{' '}
                <Code>FR-YT</Code> (Mayotte).
              </li>
              <li>
                <Code>CN</Code>: the 22 provinces, 5 autonomous regions and 4 municipalities of mainland China,
                e.g. <Code>CN-SC</Code> (Sichuan), <Code>CN-XZ</Code> (Tibet), <Code>CN-BJ</Code> (Beijing). Hong
                Kong (<Code>HK</Code>), Macau (<Code>MO</Code>) and Taiwan (<Code>TW</Code>) are countries of their own.
              </li>
            </ul>
            <ul className="list-disc space-y-1 pl-5 text-white/70">
              <li>Add the country itself first, in the same group as the region.</li>
              <li>
                Like any country, these can be in several groups at once, one row per group, and each of those rows
                has its own regions.
              </li>
              <li>
                To move one of these countries or one of their regions to another group, remove it and add it again;{' '}
                <Code>PATCH</Code> can&apos;t change their <Code>group_id</Code>.
              </li>
            </ul>
            <Pre>{`
# The US in the "visited" group, then Texas in the same group
-d '{ "country_code": "US", "country_name": "United States", "group_id": "visited" }'
-d '{ "country_code": "US", "region_code": "US-TX", "country_name": "Texas", "group_id": "visited" }'
`}</Pre>
          </Section>

          <Section id="public" title="Public lists">
            <p className="text-white/70">These don&apos;t need a key and work for anyone&apos;s shared lists.</p>
            <Endpoint id="explore" method="GET" path="/api/lists/public?q=" title="Search discoverable lists">
              <p>
                The 50 most recently updated lists on the Explore page. <Code>q</Code> optionally filters by name.
                Each list has <Code>id</Code>, <Code>name</Code>, <Code>description</Code>, <Code>updated_at</Code>,{' '}
                <Code>country_count</Code> and <Code>owner_name</Code>.
              </p>
            </Endpoint>
            <Endpoint id="public-list" method="GET" path="/api/lists/:id/public" title="Get a public list">
              <p>Any list shared by link, with its groups, countries and the owner&apos;s name.</p>
            </Endpoint>
          </Section>
        </main>
      </div>
    </div>
  )
}
