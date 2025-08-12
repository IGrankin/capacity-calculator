document.getElementById('fetchBtn').addEventListener('click', () => {
  const output = document.getElementById('output');

  chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
    if (!tabs.length) {
      output.textContent = "Нет активной вкладки отчета";
      return;
    }
    const currentUrl = tabs[0].url;

    const match = currentUrl.match(/\/space\/(\d+)\//);
    if (!match) {
      output.textContent = "Не удалось извлечь ID из URL:\n" + currentUrl;
      return;
    }
    const spaceId = match[1];
    const apiUrl = `https://dodopizza.kaiten.ru/charts/${spaceId}/boards`;

    // Получаем значение параметра
    const boardMatch = currentUrl.match(/filter_selectedBoardId=(\d+)/);
    if (!boardMatch) {
      output.textContent = "Не удалось извлечь board ID из URL:\n" + currentUrl;
      return;
    }
    const boardId = parseInt(boardMatch[1], 10);
    output.textContent = "board id is " + boardId;
    try {
      // Ждем fetch
      const response = await fetch(apiUrl, {
        method: "GET",
        headers: {
          "Referer": currentUrl
        },
        credentials: "include"
      });

      // Ждем преобразование в JSON
      const data = await response.json();

      const board = data.find(b => b.id === boardId);
      if (!board) {
        output.innerText = "Доска не найдена." + boardId;
        return;
      }

      const sprints = board.sprints
        .filter(s => s.velocity_details && typeof s.velocity_details === 'object')
        .sort((a, b) => new Date(b.start_date) - new Date(a.start_date))
        .slice(0, 3);

      const report = sprints.map(sprint => {
        const members = sprint.velocity_details.by_members
          .map(m => `${m.full_name} ${m.velocity}`)
          .join("\n");
        return `Название спринта: ${sprint.title}
Цели спринта: ${sprint.goal}
Запланировано SP: ${sprint.committed}
Выполнено SP: ${sprint.velocity}
${members}`;
      }).join("\n\n");

      const allMembers = sprints.flatMap(s => s.velocity_details.by_members);
      const grouped = {};
      for (const m of allMembers) {
        if (!grouped[m.full_name]) grouped[m.full_name] = [];
        grouped[m.full_name].push(m.velocity);
      }

      const averages = Object.entries(grouped)
        .map(([name, vals]) => {
          const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
          return `${name} ${Math.round(avg * 100) / 100}`;
        })
        .sort()
        .join("\n");

      // Новая часть: считаем среднее значение velocity по всем спринтам
      const totalVelocity = sprints.reduce((sum, sprint) => sum + sprint.velocity, 0);
      const averageVelocity = Math.round((totalVelocity / sprints.length) * 100) / 100;

      output.innerHTML = `<pre>${report}
      \n================================\n
      \nСреднее значение velocity по участникам:\n${averages}
      \nОбщее среднее значение velocity по спринтам: ${averageVelocity}</pre>`;

    } catch (e) {
      output.innerText = "Ошибка при обработке: " + e.message;
    }
  });
});
