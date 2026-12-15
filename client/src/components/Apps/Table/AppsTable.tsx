import { Fragment, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { bindActionCreators } from 'redux';

import { App, Category } from '../../../interfaces';
import { actionCreators } from '../../../store';
import { State } from '../../../store/reducers';
import { appTemplate } from '../../../utility';
import { resolveAppUrl } from '../../../utility/appUrl';
import { TableActions } from '../../Actions/TableActions';
import { Message } from '../../UI';
import {
  SortableTable,
  SortEnd,
} from '../../UI/Tables/SortableTable/SortableTable';

// Redux
// Typescript
// UI
interface Props {
  openFormForUpdating: (data: Category | App) => void;
}

// The URL the app opens, marked as internal or external once it has both
const appUrlCell = (app: App): string => {
  const { url, type } = resolveAppUrl(app);

  return app.url.trim() && app.externalUrl?.trim() ? `${url} (${type})` : url;
};

export const AppsTable = ({ openFormForUpdating }: Props): JSX.Element => {
  const categoryInEdit = useSelector(
    (state: State) => state.apps.categoryInEdit
  );
  const config = useSelector((state: State) => state.config.config);

  const dispatch = useDispatch();
  const { deleteApp, updateApp, pinApp, createNotification, reorderApps } =
    bindActionCreators(actionCreators, dispatch);

  const [localApps, setLocalApps] = useState<App[]>([]);

  // Copy apps array
  useEffect(() => {
    if (categoryInEdit) {
      setLocalApps([...categoryInEdit.apps]);
    }
  }, [categoryInEdit]);

  // Drag and drop handler
  const dragEndHandler = ({ sourceIndex, destinationIndex }: SortEnd): void => {
    if (config.useOrdering !== 'orderId') {
      createNotification({
        title: 'Error',
        message: 'Custom order is disabled',
      });
      return;
    }

    if (destinationIndex == null || sourceIndex < 0) {
      return;
    }

    const tmpApps = [...localApps];
    const [movedApp] = tmpApps.splice(sourceIndex, 1);
    tmpApps.splice(destinationIndex, 0, movedApp);

    setLocalApps(tmpApps);

    const categoryId = categoryInEdit?.id || -1;
    reorderApps(tmpApps, categoryId);
  };

  // Action hanlders
  const deleteAppHandler = (id: number, name: string) => {
    const categoryId = categoryInEdit?.id || -1;

    const proceed = window.confirm(`Are you sure you want to delete ${name}?`);
    if (proceed) {
      deleteApp(id, categoryId);
    }
  };

  const updateAppHandler = (id: number) => {
    const app = categoryInEdit?.apps.find((b) => b.id === id) || appTemplate;

    openFormForUpdating(app);
  };

  const pinAppHandler = (id: number) => {
    const app = categoryInEdit?.apps.find((b) => b.id === id) || appTemplate;

    pinApp(app);
  };

  const changeAppVisibiltyHandler = (id: number) => {
    const app = categoryInEdit?.apps.find((b) => b.id === id) || appTemplate;

    const categoryId = categoryInEdit?.id || -1;
    const [prev, curr] = [categoryId, categoryId];

    updateApp(id, { ...app, isPublic: !app.isPublic }, { prev, curr });
  };

  return (
    <Fragment>
      {!categoryInEdit ? (
        <Message isPrimary={false}>
          Switch to grid view and click on the name of category you want to edit
        </Message>
      ) : (
        <Message isPrimary={false}>
          Editing apps from&nbsp;<span>{categoryInEdit.name}</span>
          &nbsp;category
        </Message>
      )}

      {categoryInEdit && (
        <SortableTable
          headers={['Name', 'URL', 'Icon', 'Visibility', 'Category', 'Actions']}
          items={localApps}
          onDragEnd={dragEndHandler}
          renderRow={(app, { isDragging }) => (
            <>
              <td style={{ width: '200px' }}>{app.name}</td>
              <td style={{ width: '200px' }}>{appUrlCell(app)}</td>
              <td style={{ width: '200px' }}>{app.icon}</td>
              <td style={{ width: '200px' }}>
                {app.isPublic ? 'Visible' : 'Hidden'}
              </td>
              <td style={{ width: '200px' }}>{categoryInEdit.name}</td>

              {!isDragging ? (
                <TableActions
                  entity={app}
                  deleteHandler={deleteAppHandler}
                  updateHandler={updateAppHandler}
                  pinHanlder={pinAppHandler}
                  changeVisibilty={changeAppVisibiltyHandler}
                />
              ) : (
                <td />
              )}
            </>
          )}
        />
      )}
    </Fragment>
  );
};
