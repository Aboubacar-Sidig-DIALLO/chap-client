import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { profilePhotoSrc } from "@/lib/api"
import { getInitials } from "../lib/format"
import type { ChatUser } from "../types"

interface UserAvatarProps extends React.ComponentProps<typeof Avatar> {
  user: ChatUser
}

/**
 * Avatar d'un utilisateur : sa photo de profil ou, à défaut (pas de photo,
 * pas encore chargée, introuvable), ses initiales. `children` s'ajoute à
 * l'image (ex. une infobulle, une pastille de présence).
 */
export function UserAvatar({ user, children, ...props }: UserAvatarProps) {
  const src = profilePhotoSrc(user.avatarUrl)

  return (
    <Avatar {...props}>
      {src && <AvatarImage src={src} alt={user.name} draggable={false} />}
      <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
      {children}
    </Avatar>
  )
}
