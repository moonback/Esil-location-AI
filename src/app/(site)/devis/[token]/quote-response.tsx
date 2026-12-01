"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { respondToQuote } from "@/app/actions/quote-response";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function QuoteResponse({ token }: { token: string }) {
  const [pending, start] = useTransition();
  const answer = (accept: boolean) =>
    start(async () => {
      const result = await respondToQuote(token, accept);
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });

  return (
    <>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button disabled={pending}>Accepter le devis</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Accepter ce devis ?</AlertDialogTitle>
            <AlertDialogDescription>
              Votre acceptation nous permet de confirmer la location. Le matériel est réservé à la confirmation, sous réserve de disponibilité.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => answer(true)}>Accepter le devis</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" disabled={pending}>Refuser</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Refuser ce devis ?</AlertDialogTitle>
            <AlertDialogDescription>Nous serons informés de votre refus. Vous pourrez toujours nous demander une nouvelle proposition.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => answer(false)}>Refuser le devis</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
