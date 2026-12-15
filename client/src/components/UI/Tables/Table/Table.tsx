import classes from './Table.module.css';

interface Props {
  children: React.ReactNode;
  headers: string[];
  innerRef?: any;
  className?: string;
}

export const Table = (props: Props): JSX.Element => {
  return (
    <div
      className={[classes.TableContainer, props.className]
        .filter(Boolean)
        .join(' ')}
      ref={props.innerRef}
    >
      <table className={classes.Table}>
        <thead className={classes.TableHead}>
          <tr>
            {props.headers.map(
              (header: string, index: number): JSX.Element => (
                <th key={index}>{header}</th>
              )
            )}
          </tr>
        </thead>
        <tbody className={classes.TableBody}>{props.children}</tbody>
      </table>
    </div>
  );
};
