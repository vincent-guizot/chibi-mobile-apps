import { BadgeCheck, Ban, Flag, MessageCircle, Shield, Users, type LucideIcon } from "lucide-react";

export interface Guideline {
  title: string;
  short: string;
  icon: LucideIcon;
  tone: string;
  means: string[];
  notAllowed: string[];
  tips: string[];
}

/** Draf isi pedoman komunitas (bahasa mengikuti mockup). Tim Chibi perlu meninjau dan menyetujui teks final. */
export const GUIDELINES: Guideline[] = [
  {
    title: "Be Respectful",
    short: "Treat everyone with kindness and respect.",
    icon: Users,
    tone: "bg-[#E3EEFF] text-[#0B63F6]",
    means: ["Be kind and considerate in your conversations.", "Respect different backgrounds, cultures, and opinions.", "Use appropriate language and avoid offensive remarks.", "Keep discussions positive and constructive."],
    notAllowed: ["Insulting, bullying, or harassing other members.", "Hate speech, discrimination, or stereotypes.", "Inappropriate jokes or comments about sensitive topics.", "Pressuring others to share personal information or do something they're not comfortable with."],
    tips: ["Be yourself and let others be themselves.", "Listen and be open to different perspectives.", "If you disagree, keep the conversation respectful.", "Spread positivity and support other members."],
  },
  {
    title: "Be Safe",
    short: "Keep your personal information secure.",
    icon: Shield,
    tone: "bg-[#FFE3E5] text-[#D3202A]",
    means: ["Share personal details only when you feel comfortable.", "Meet in public places and tell a friend where you are going.", "Use official Chibi events and groups to meet people.", "Report anything that feels unsafe."],
    notAllowed: ["Sending money to other members or asking for money.", "Sharing another member's chats, photos, or contact details without permission.", "Phishing, scams, or investment and gambling offers."],
    tips: ["Chibi staff never ask for your password or for payment outside the app.", "Keep early conversations inside Chibi.", "Trust your instincts and block if unsure."],
  },
  {
    title: "Be Genuine",
    short: "Be honest about yourself and your intentions.",
    icon: BadgeCheck,
    tone: "bg-[#FFF0D0] text-[#F59E0B]",
    means: ["Use your real name and recent photos of yourself.", "Be clear about what you are looking for.", "Keep your profile information accurate."],
    notAllowed: ["Fake, stolen, or impersonating profiles.", "Pretending to be Chibi staff.", "Multiple accounts to avoid a ban."],
    tips: ["Add a few clear photos.", "Write a short bio that sounds like you.", "Get the verified badge when available."],
  },
  {
    title: "Keep It Positive",
    short: "Share positive and meaningful conversations.",
    icon: MessageCircle,
    tone: "bg-[#EFE6FF] text-[#7C4DFF]",
    means: ["Start conversations with something friendly.", "Respect when someone does not reply or says no.", "Keep group chats on topic and welcoming."],
    notAllowed: ["Spam, repeated unwanted messages, or chain messages.", "Advertising or selling without permission.", "Flooding groups with off-topic content."],
    tips: ["Ask about hobbies, food, or travel.", "Give people space to respond.", "Celebrate other members' posts."],
  },
  {
    title: "No Harmful Behavior",
    short: "Harassment, hate speech, and inappropriate content are not allowed.",
    icon: Ban,
    tone: "bg-[#DDF5E6] text-[#1E9E54]",
    means: ["Keep Chibi free of threats and intimidation.", "Keep photos and posts appropriate for everyone.", "Respect decisions of group moderators and Chibi staff."],
    notAllowed: ["Threats, stalking, or repeated unwanted contact.", "Nudity or sexual content.", "Promoting violence, self-harm, or illegal activity."],
    tips: ["Step away if a conversation gets heated.", "Use block and report tools early.", "Ask the support team if you are unsure."],
  },
  {
    title: "Report & Support",
    short: "Help us keep Chibi safe by reporting violations.",
    icon: Flag,
    tone: "bg-[#FFE3E5] text-[#D3202A]",
    means: ["Report members, messages, or posts that break these guidelines.", "Provide details or screenshots if you have them.", "Block members who make you uncomfortable."],
    notAllowed: ["False reports made to harm someone.", "Retaliating against someone who reported you."],
    tips: ["Our moderation team reviews every report, usually within 1 to 2 days.", "We never tell the reported member who filed it.", "You will be notified of the outcome."],
  },
];
