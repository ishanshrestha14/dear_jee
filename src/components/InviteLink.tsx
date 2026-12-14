import { useState } from 'react'
import { Check, Link as LinkIcon } from 'lucide-react'
import { Button } from './Button'

/**
 * The unlinked empty state's main action: a copyable /join/<code> URL to
 * send to your partner in whatever app you already text in.
 */
export function InviteLink({ inviteCode }: { inviteCode: string }) {
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}/join/${inviteCode}`

  async function copy() {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Dear Jee', url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // The user dismissed the share sheet, or the clipboard was refused.
      // Nothing to recover from; the URL is on screen to copy by hand.
    }
  }

  return (
    <div className="mx-auto mt-8 max-w-sm">
      <p className="break-all rounded-control border border-paper-edge bg-paper-app px-3 py-3 font-ui text-xs text-ink-muted">
        {url}
      </p>
      <Button variant="primary" onClick={() => void copy()} className="mt-4">
        {copied ? <Check size={16} strokeWidth={1.5} /> : <LinkIcon size={16} strokeWidth={1.5} />}
        {copied ? 'Copied' : 'Copy invite link'}
      </Button>
    </div>
  )
}
