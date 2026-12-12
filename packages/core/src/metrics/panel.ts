export type NoticeTone = 'info' | 'warning';

export interface NoticePanel {
  kind: 'notice';
  tone: NoticeTone;
  text: string;
}

export type Panel = NoticePanel;
