// A Server Component (no 'use client'): it imports @monoline/react and renders these parts on the server.
import '@monoline/css/components/alert.css';
import '@monoline/css/components/badge.css';
import '@monoline/css/components/card.css';
import {Alert, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle} from '@monoline/react';
import {Demo} from './demo';

export default function Page() {
  return (
    <main>
      <Card>
        <CardHeader>
          <CardTitle>Rendered on the server</CardTitle>
          <CardDescription>Imported from @monoline/react in a Server Component.</CardDescription>
        </CardHeader>
        <CardContent>
          <Badge variant="accent">New</Badge>
          <Alert title="Server alert">Plain markup, no handlers.</Alert>
          <Button variant="line">Server button</Button>
        </CardContent>
      </Card>
      <Demo />
    </main>
  );
}
