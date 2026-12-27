export type NoticeTone = 'info' | 'warning';

export interface Panel {
  kind: string;
}

export interface NoticePanel extends Panel {
  kind: 'notice';
  tone: NoticeTone;
  text: string;
}
