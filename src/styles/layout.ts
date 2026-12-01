import { css } from '@emotion/css';

export const layout = {
  item: css`
    display: flex;
    align-items: inherit;
  `,
  row: css`
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: 100%;
    max-width: 100%;
  `,
  column: css`
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    height: 100%;
    max-width: 100%;
  `,
  between: css`
    justify-content: space-between;
  `,
  end: css`
    justify-content: flex-end;
  `,
  compact: css`
    gap: 4px;
  `,
};
