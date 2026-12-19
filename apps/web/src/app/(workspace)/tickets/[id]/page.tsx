import { notFound } from 'next/navigation';
import { TicketView } from '@/components/ticket-view';

export default async function TicketPage({ params, searchParams }: {
  params: Promise<{ id: string; }>;
  searchParams: Promise<{ created?: string; }>;
}) {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id) || Number(id) < 1 || Number(id) > 2147483647) notFound();
  return <TicketView id={Number(id)} created={(await searchParams).created === '1'} />;
}
